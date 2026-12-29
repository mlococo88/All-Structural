/* apps/steel-bridge/engine/drawings.js — the geometry the drawings and the 3D view show, and the three drawings: framing plan, girder
   elevation, typical cross-section (window.SBDDrawings). Classic script, no DOM. Display and export only: nothing here feeds a result.
   Needs (loaded first, read at call time): shared/dxf.js (SharedDxf), engine/model.js, engine/framing.js (SBDFraming), engine/stiffeners.js
   (SBDStiffeners); engine/loads.js (SBDLoads) for the barriers, curbs, sidewalks, median and wearing surface on the cross-section;
   engine/crossframes.js (SBDCrossframes) for the diaphragm option.

   Ported 2026-10-30 from GirderDetail ("Steel Bridge Design.html"):
     - dxfPlan (anchor `function dxfPlan(D, C) {`): framing plan, girders, top flanges, support lines with skew, cross-frames, RIDOT stepped
       lines, connection plates, bearing and intermediate stiffeners, field splices, dimensions, framing tables;
     - dxfElev (anchor `function dxfElev(D, C) {`): girder elevation with plate changes, stiffeners, splices, stud zones, bearings,
       dimensions and the plate schedule;
     - dxfSection and dxfApp (anchors `function dxfSection(D, C) {`, `function dxfApp(D, xL, xR, yTop) {`), with dfFoot / dfApp
       (anchors `function dfFoot(R) {`, `function dfApp(R) {`): typical cross-section with the deck, haunch, girders and appurtenances,
       dimensions and general notes;
     - dxfTable, dxfNotes, dxfTag (helpers).
   Added 2026-10-30 (SB2-DW5): opt.k (draw at a given plot scale: the sheets of engine/sheets.js choose it) and opt.RS (the results of
   engine/sheets.js results()): the top splice plates on the plan (GirderDetail dxfPlan) and the splice plates and web bolts on the
   elevation, from the Field splices design (splR, splElev). The sheets with border and title block, the moment envelope, camber,
   weld symbols, quantities and the detail sheets are in engine/sheets.js. Sheet references ("SEE SHEET ...") are left out of the tags.

   Geometry (model()): GirderDetail draws one set of plates for every girder at the same stations. Here each cross-section girder i takes
   the plates of the plate girder that loads it (girders[j].line = i; else the first girder of the same position, exterior for G1 and
   G_nb, interior otherwise; else the first girder), and the plate, stiffener, stud and splice stations (analysis stations, ft, along the
   centerline spans) are mapped to the girder's own stations with SBDFraming.toG (proportionally within each span; the same stations when
   the girder's spans equal the centerline spans, i.e. all supports equally skewed). Decision recorded in fixlog/steel-bridge.md (SB2-DW1).

   Units: plan stations and spacings ft; drawings full size in inches (DXF units inches, $INSUNITS 1); plates in. */
(function () {
  'use strict';
  const X_ = () => window.SharedDxf;
  const nm = v => (v === '' || v == null ? NaN : +v);
  const f0 = v => (+v).toFixed(0), f2 = v => (+v).toFixed(2), f3 = v => (+v).toFixed(3);
  const frac = v => X_().frac(v), dIn = v => `${X_().frac(v)}"`, dFI = v => X_().fmtFtIn16(v);   // DIM16 (2026-11-30): feet-inches to 1/16 in
  /* the plot scales offered (GirderDetail DXF_SC): 1" = k" */
  const SCALES = [1, 2, 3, 4, 6, 8, 12, 16, 24, 32, 48, 64, 96, 120, 240, 360, 480, 600, 720, 960, 1200];
  const SCALE_NAME = { 1: 'FULL SIZE', 2: '6" = 1\'-0"', 3: '4" = 1\'-0"', 4: '3" = 1\'-0"', 6: '2" = 1\'-0"', 8: '1 1/2" = 1\'-0"', 12: '1" = 1\'-0"', 16: '3/4" = 1\'-0"', 24: '1/2" = 1\'-0"',
    32: '3/8" = 1\'-0"', 48: '1/4" = 1\'-0"', 64: '3/16" = 1\'-0"', 96: '1/8" = 1\'-0"', 120: '1" = 10\'-0"', 240: '1" = 20\'-0"', 360: '1" = 30\'-0"', 480: '1" = 40\'-0"', 600: '1" = 50\'-0"',
    720: '1" = 60\'-0"', 960: '1" = 80\'-0"', 1200: '1" = 100\'-0"' };
  /* the smallest plot scale at which `len` inches fits `paper` inches */
  const scaleFor = (len, paper) => SCALES.find(k => len / k <= paper) || SCALES[SCALES.length - 1];
  /* MDSTY phase 5 (2026-12-10): MassDOT drafting puts a view's title under the view, centered on it and underlined (SBDSheets ulTitles
     underlines every title 1.25 h or taller), with its scale under the title. vtitle(D, l, cx, yBot, t, o): the title (o.hh × h tall, default
     1.6) with its top 2 h below yBot, centered on x = cx; "SCALE: …" (0.8 h) under it unless o.scale === false; returns the y 0.3 h below
     the scale line's text (where the view's tables or notes may start). */
  function vtitle(D, l, cx, yBot, t, o) { o = o || {}; const h = D.h, hh = (o.hh || 1.6) * h, y = yBot - 2 * h - 0.82 * hh;
    if (o.bub) { const w = txW(t, hh), r = BUB_R * h, g = 0.5 * h, x0 = cx - (w + g + 2 * r) / 2, bx = x0 + w + g + r, by = y + 0.36 * hh, yU = y - 0.22 * hh;   // CAD-2: the title and its bubble centered together
      D.text(l, x0 + w / 2, y, hh, t, 1); D.line(l, x0 + w, yU, bx - Math.sqrt(Math.max(r * r - (by - yU) * (by - yU), 0)), yU); bubble(D, l, bx, by, o.bub, 'title'); }
    else D.text(l, cx, y, hh, t, 1);
    if (o.scale === false) return y - 0.22 * hh - 0.3 * h;
    const sn = k => SCALE_NAME[k] || '1:' + k, ys = y - 0.22 * hh - 1.1 * h - 0.82 * 0.8 * h;
    if (!o.vk) { D.text(l, cx, ys, 0.8 * h, `SCALE: ${sn(o.vs || D.k)}`, 1);   // DIADET: o.vs, a view drawn at its own scale (magnified on the sheet)
      return ys - 0.1 * 0.8 * h - 0.3 * h; }
    // VEXEL (2026-12-10): a view drawn with an exaggerated vertical scale names both scales, the exaggeration on a second line
    const y2 = ys - 1.25 * 0.8 * h; D.text(l, cx, ys, 0.8 * h, `HORIZONTAL SCALE: ${sn(D.k)}   VERTICAL SCALE: ${sn(o.vk)}`, 1);
    D.text(l, cx, y2, 0.8 * h, `VERTICAL SCALE EXAGGERATED x${+(D.k / o.vk).toFixed(2)}: DEPTHS AND THICKNESSES NOT TO SCALE, USE THE DIMENSIONS`, 1); return y2 - 0.1 * 0.8 * h - 0.3 * h; }
  /* CAD-2 (2026-12-12): MassDOT section symbols. Bridge Manual Part I (2024) 4.2.1.1: sections numbered in order from the start to the end
     of the construction drawings, Section 1 first, no number repeated. The symbol as Part II Dwg. 3.3.3, 3.6.2 and 3.6.3: a circle split by a
     horizontal line, the section number above it and, below it, the sheet where the other end of the reference is ("-" on the same sheet).
     bubble(D, l, cx, cy, key, role): the circle at (cx, cy), radius BUB_R h; its two texts are placeholders tagged e.sec = { key, role, part }
     (role 'cut' on the view cut, 'title' under the section; part 'n' the number, 'sh' the sheet), filled in by SBDSheets.build once every
     sheet is drawn: sections numbered in sheet order by their first symbol. cutMark(D, l, p0, p1, dir, key): the cut from p0 to p1 (the
     plane seen edge-on), dir the unit direction of sight: the bubble beyond p0 with a solid triangle on its dir side pointing that way, and at
     p1 a short leg along dir with an arrowhead (Dwg. 3.6.2). Returns nothing. */
  const BUB_R = 1.5;
  function bubble(D, l, cx, cy, key, role) { const h = D.h, r = BUB_R * h;
    D.circle(l, cx, cy, r); D.line(l, cx - r, cy, cx + r, cy);
    D.text(l, cx, cy + 0.3 * h, 1.1 * h, '0', 1); D.E[D.E.length - 1].sec = { key, role, part: 'n' };
    D.text(l, cx, cy - 0.3 * h - 0.82 * 0.8 * h, 0.8 * h, '-', 1); D.E[D.E.length - 1].sec = { key, role, part: 'sh' }; }
  function cutMark(D, l, p0, p1, dir, key) { const h = D.h, r = BUB_R * h, L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1, u = [(p0[0] - p1[0]) / L, (p0[1] - p1[1]) / L], n = [-dir[1], dir[0]];
    const c = [p0[0] + u[0] * r, p0[1] + u[1] * r], t0 = [c[0] + dir[0] * r, c[1] + dir[1] * r], a = 0.7 * r;
    D.line(l, p0[0], p0[1], p1[0], p1[1]); bubble(D, l, c[0], c[1], key, 'cut');
    D.solid(l, [[t0[0] + n[0] * a, t0[1] + n[1] * a], [t0[0] - n[0] * a, t0[1] - n[1] * a], [t0[0] + dir[0] * 1.3 * a, t0[1] + dir[1] * 1.3 * a]], { opaque: true });
    const q = [p1[0] + dir[0] * 2 * h, p1[1] + dir[1] * 2 * h]; D.line(l, p1[0], p1[1], q[0], q[1]); arrow(D, l, q, p1); }
  /* VEXEL (2026-12-10, engineer: "exaggerate the web height and indicate that on the sheet"): the vertical exaggeration of a girder elevation
     drawn at the horizontal scale k with its deepest web Dmax (in): 1 where the web is drawn 0.5 in tall or more; else k / kv, kv the largest
     scale of the list that divides k (a whole exaggeration) at which the web is drawn at least 0.75 in tall (1 where none) */
  const vexFor = (k, Dmax) => { if (!(Dmax > 0) || Dmax / k >= 0.5) return 1; const kv = [...SCALES].reverse().find(q => q < k && k % q === 0 && Dmax / q >= 0.75); return kv ? k / kv : 1; };
  const TXT = 0.10;   // plotted text height, in (GirderDetail DXF_DEF.txt)
  const TH = (D, hh) => D.th ? D.th(hh) : hh;   // CAD-4 (2026-12-13): a text of height hh as D draws it (SBDSheets paper D: at least 0.125 in plotted)
  const TF = { v: 0 };   // CAD-4: the smallest text height (drawing units) while SBDSheets draws a paper D sheet (0 otherwise); txW measures with it

  /* plate girder (index in P.girders) of cross-section girder i of nb */
  function plateGirderOf(P, i, nb) {
    const G = P.girders || [], ext = i === 0 || i === nb - 1;
    let j = G.findIndex(g => Array.isArray(g.lines) && g.lines.includes(i)); if (j >= 0) return j;   // SB-2 (2026-11-12): the girder type assigned to the line (absent lines: as before)
    j = G.findIndex(g => Number.isInteger(g.line) && g.line === i); if (j >= 0) return j;
    j = G.findIndex(g => (g.position === 'exterior') === ext); if (j >= 0) return j;   // SBPR (2026-11-30, engineer decision A): every plate girder of the position (was: those without a set line); engine/analysis.js plateOfLine is the same rule
    return 0;
  }

  /* the appurtenance footprints across the deck (GirderDetail dfFoot + dfApp): x in ft from the left deck edge, base y0 and height h in
     inches above the deck top; barrier 34 in and railing / fence 42 in high are schematic (sch). R = SBDLoads.compute(...)
     FOB (2026-11-24, engineer: "a fence or railing on top of the concrete barrier … the renderings … show it as basically embedded in the
     concrete"; display only): a railing or fence over a barrier or a curb stands on its top surface (topAt below), in every renderer that
     reads these items (Drawings tab and sheets DXF, the Loads & LLDF graphic and its DXF, the 3D view). The top is that of the schematic
     barrier outline BAR_SCH (w = the barrier width at the deck by 34 in, the shape the Drawings tab draws); the Loads & LLDF graphic and the
     3D view draw the barrier as a 34 in block, the same top over the flat 0.42 w (schematic, accepted by the engineer 2026-12-02, fixlog SBAPPR3, GD21: beyond it, on the sloped traffic
     face, they show the post starting below the block's top). */
  const APP_H = { bar: 34, rail: 42 };
  /* the schematic barrier outline as fractions [u / w, y / h] (u from the deck edge toward the roadway): the shape the DXF has drawn since
     GirderDetail (flat top over 0.42 w, traffic face sloping to 0.12 h at the toe) */
  const BAR_SCH = [[0, 0], [0, 1], [0.42, 1], [0.62, 0.3], [1, 0.12], [1, 0]];
  /* barOutline(a): barrier item a's outline [[u, y]] in inches, u from its own deck edge toward the roadway, y above its base a.y0 (GEOM:
     a barrier entered by its geometry, BARG, has its own outline a.pts, shared/barrier.js; else the schematic BAR_SCH) */
  /* FENCE (2026-12-14, display only; engineer: "look more like a fence and not a single line"): a railing or fence (a.k 'rail' / 'fence',
     a.h high, a.sd 'L' / 'R') drawn schematically within ±3 in of its line; the typical section (appDraw) and the on-screen sections
     (gfxdet, gfxa) draw it. FENCE-PS (2026-12-22): the parts are in shared/barrier.js, also used by PS Bridge (were written here). */
  const fenceParts = a => window.SharedBarrier.fenceParts(a);
  function barOutline(a) { if (a.pts) return a.pts; const w = (a.x1 - a.x0) * 12; return BAR_SCH.map(([f, g]) => [f * w, g * a.h]); }
  /* barPts(a): the same outline in deck coordinates [[x ft from the left deck edge, y in above the deck top]] (the graphics and the 3D view) */
  function barPts(a) { return barOutline(a).map(([u, y]) => [a.sd === 'R' ? a.x1 - u / 12 : a.x0 + u / 12, a.y0 + y]); }
  /* topOf(pts, u): the top surface of an outline [[u, y]] at u (the highest y of its edges over u), null where the outline is not over u */
  function topOf(pts, u) { let t = null; const n = pts.length;
    for (let i = 0; i < n; i++) { const [a0, a1] = pts[i], [b0, b1] = pts[(i + 1) % n], lo = Math.min(a0, b0), hi = Math.max(a0, b0);
      if (u < lo - 1e-9 || u > hi + 1e-9) continue; const y = hi - lo < 1e-9 ? Math.max(a1, b1) : a1 + (b1 - a1) * (u - a0) / (b0 - a0); t = t === null ? y : Math.max(t, y); }
    return t; }
  /* topAt(items, sd, x): the elevation (in above the deck top) of the top of the barrier or curb on side sd under x (ft from the left deck
     edge), null where neither is under x: the base of a railing or fence there (FOB) */
  function topAt(items, sd, x) {
    for (const a of items) { if (a.sd !== sd || (a.k !== 'bar' && a.k !== 'curb')) continue; const u = (sd === 'R' ? a.x1 - x : x - a.x0) * 12;
      const t = a.k === 'curb' ? (u >= -1e-6 && u <= (a.x1 - a.x0) * 12 + 1e-6 ? a.h : null) : topOf(barOutline(a), u); if (t !== null) return a.y0 + t; }
    return null; }
  function appOf(R) {
    const b = R.b, dl = R.p.dl, D = R.dead, Wd = D.Wd, byId = id => D.per.find(L => L.id === id), out = [];
    const sw = { L: nm(dl.swL) > 0 ? nm(dl.swL) : 0, R: nm(dl.swR) > 0 ? nm(dl.swR) : 0 }, swT = { L: nm(dl.swThkL), R: nm(dl.swThkR) };
    const medW = nm(dl.medW) > 0 ? nm(dl.medW) : 0, med = { w: medW, t: nm(dl.medThk), x0: Wd / 2 - medW / 2, x1: Wd / 2 + medW / 2, joint: dl.medJoint === 'yes' };
    const ed = {}; ['L', 'R'].forEach(sd => { const e = b.edge && b.edge[sd];
      ed[sd] = e && e.mode === 'curb' ? { curb: true, cw: e.cw > 0 && e.ch > 0 ? e.cw / 12 : 0, ch: e.cw > 0 && e.ch > 0 ? e.ch : 0, rp: e.rp } : { curb: false, w: e && e.mode === 'barrier' ? (e.bw > 0 ? e.bw : 0) : b.barrier > 0 ? b.barrier : 0, geo: e && e.mode === 'barrier' && e.geo && e.geo.ok ? e.geo : null, pre: e && e.mode === 'barrier' && e.pre ? e.pre : null }; });
    const surf = x => { for (const sd of ['L', 'R']) if (sw[sd] && (sd === 'L' ? x <= sw.L + 1e-9 : x >= Wd - sw.R - 1e-9)) return swT[sd]; if (med.w && x >= med.x0 - 1e-9 && x <= med.x1 + 1e-9) return med.t; return 0; };
    ['L', 'R'].forEach(sd => { if (!sw[sd]) return; const a = sd === 'L' ? 0 : Wd - sw[sd]; out.push({ k: 'sw', sd, x0: a, x1: a + sw[sd], y0: 0, h: swT[sd], L: byId('sw' + sd) }); });
    if (med.w) out.push({ k: 'med', x0: med.x0, x1: med.x1, y0: 0, h: med.t, joint: med.joint, L: byId('med') });
    // FOB: the railing of a curb edge and a sidewalk railing or fence stand on the top of the barrier or curb under them, else on the deck,
    // sidewalk or median surface (as before; a curb railing over its curb was already on the curb top)
    const base = (sd, x) => { const t = topAt(out, sd, x); return t !== null ? t : surf(x); };
    ['L', 'R'].forEach(sd => { const e = ed[sd], y0 = sw[sd] ? swT[sd] : 0, X0 = w => sd === 'L' ? [0, w] : [Wd - w, Wd];
      if (!e.curb) { if (e.w > 0 && !(e.pre && !e.geo)) { const [x0, x1] = X0(e.w);   // GEOM (2026-11-24): a barrier from its geometry (BARG) with its own outline and height
        out.push(e.geo ? { k: 'bar', sd, x0, x1, y0, h: e.geo.h, pts: e.geo.pts.map(p => [p[0], p[1]]), geo: true, L: byId('bar' + sd) } : { k: 'bar', sd, x0, x1, y0, h: APP_H.bar, sch: true, L: byId('bar' + sd) }); }
        // SBRAIL (2026-12-09, display only): a standard railing's metal railing (S3-MTL4 posts, the CP-MTL3 top rail) drawn as a railing at its load point,
        // on the top of the concrete under it (else the deck or sidewalk); a steel railing with no concrete draws no barrier block
        const rl = e.pre ? byId('brail' + sd) : null; if (rl) out.push({ k: 'rail', sd, x: rl.x, y0: base(sd, rl.x), h: APP_H.rail, sch: true, L: rl });   // rl.x: from the left deck edge (dead())
        return; }
      if (e.cw > 0) { const [x0, x1] = X0(e.cw); out.push({ k: 'curb', sd, x0, x1, y0, h: e.ch, L: byId('curb' + sd) }); }
      const rl = byId('rail' + sd); if (rl) out.push({ k: 'rail', sd, x: rl.x, y0: base(sd, rl.x), h: APP_H.rail, sch: true, L: rl }); });
    ['L', 'R'].forEach(sd => { const L = byId('fence' + sd); if (L) out.push({ k: 'fence', sd, x: L.x, y0: base(sd, L.x), h: APP_H.rail, sch: true, L }); });
    const ws = byId('ws'); if (ws) out.push({ k: 'ws', x0: ws.x0, x1: ws.x1, y0: 0, h: ws.thk > 0 ? ws.thk : 0, L: ws });
    D.per.filter(L => /^ovl\d/.test(L.id)).forEach(L => out.push({ k: 'ovl', x0: L.x0, x1: L.x1, y0: 0, h: L.thk > 0 ? L.thk : 0, L }));
    return { Wd, items: out };
  }

  /* model(P, opt): the drawing geometry of project P. opt.studZones: pitch zones [{ x1, x2 (analysis stations, ft), nr, p (in) }] (default
     P.studs.zones). Returns { errors } or { errors: [], warnings, nb, ys, sup, spans, skews, cont, splices, FR, frames, orient, girders,
     deck, app, xs, cf, stf, mat, P }. girders[i] = { i, label, y, x0, bear (own stations, ft), pg (plate girder index), ext, segs: [{ s0,
     s1 (own ft), x0, x1 (analysis ft), D, tw, topB, topT, botB, botT }], cps: [{ s, side (+1 toward G(i+1), −1 toward G(i−1)) }],
     stiff: [own ft], studs: [{ s0, s1, nr, p }], spl: [own ft], Dmax, tTmax, tBmax }. */
  function model(P, opt) {
    opt = opt || {};
    const FRM = window.SBDFraming, SB = window.SBDStiffeners, M = window.SBDModel;
    if (!FRM) return { errors: ['The framing engine is not loaded.'] };
    const L = FRM.compute(P); if (L.errors.length) return { errors: L.errors.map(e => `Framing: ${e}`) };
    const FR = L.FR, m = L.m, nb = m.nb, sup = m.sup, warnings = [];
    if (!(P.girders || []).length || !(P.girders[0].segments || []).length) return { errors: ['The project has no plate girder (Girders & plates tab).'] };
    const st = P.stiffeners || (M ? M.defaultStiffeners() : null), ly = (st && st.layout) || { web: 'unstiffened' };
    const zonesAll = opt.studZones || ((P.studs || {}).zones) || [], zonesOf = i => (opt.studZonesBy && opt.studZonesBy[i]) || zonesAll;   // SBLINE: opt.studZonesBy[i], girder line i's own zones
    const girders = FR.girders.map((g, i) => {
      const pg = plateGirderOf(P, i, nb), G = P.girders[pg], toG = x => FRM.toG(FR, i, sup, x), toX = s => FRM.toX(FR, i, sup, s);
      const segs = G.segments.map(s => ({ s0: toG(s.x0), s1: toG(s.x1), x0: s.x0, x1: s.x1, D: s.D, tw: s.tw, topB: s.topB, topT: s.topT, botB: s.botB, botT: s.botT, ...(s.shape != null ? { shape: s.shape } : {}) }));   // ROLL (2026-11-23): the rolled shape name goes with the plates
      const cps = g.pts.filter(q => q.f.type !== 'sup').map(q => ({ s: q.s, side: q.side === 'R' ? 1 : -1 })).sort((a, b) => a.s - b.s);
      const ints = [...new Set(cps.map(q => +toX(q.s).toFixed(3)))].sort((a, b) => a - b), Dmax = Math.max(...segs.map(s => s.D));
      let stiff = [];
      if (SB && ly.web !== 'unstiffened') { try { stiff = SB.girderBays(ly, Dmax, sup, m.cont, sup, ints, pg + 1).flatMap(B => SB.bayX(B)).map(toG); } catch (e) { warnings.push(`G${i + 1}: stiffener layout not drawn (${e.message}).`); } }
      const studs = zonesOf(i).filter(z => nm(z.x2) > nm(z.x1)).map(z => ({ s0: toG(+z.x1), s1: toG(+z.x2), nr: +z.nr, p: +z.p }));
      return { i, label: `G${i + 1}`, y: g.y, x0: g.x0, bear: g.bear.slice(), pg, ext: i === 0 || i === nb - 1, segs, cps, stiff, studs, spl: m.splices.map(toG), splX: m.splices.slice(), Dmax,
        tTmax: Math.max(...segs.map(s => s.topT)), tBmax: Math.max(...segs.map(s => s.botT)), ints };
    });
    const xs = P.xs || (M ? M.defaultXs(P) : {}), d = P.deck || {};
    const deck = { ts: +d.ts || 0, tdeck: +d.tdeck || +d.ts || 0, haunch: +d.haunch || 0, ohL: +xs.ohL || 0, ohR: +xs.ohR || 0, composite: d.composite !== false };
    deck.tX = +d.tOH > deck.tdeck ? +d.tOH - deck.tdeck : 0; if (deck.tX > 0) deck.tOH = +d.tOH;   // DKOH (2026-12-16): the thickened overhang, below the slab from each deck edge to the exterior girder's top flange tip
    deck.Wd = FR.ys[nb - 1] + deck.ohL + deck.ohR;
    let app = null;
    if (window.SBDLoads) { try { const LD = window.SBDLoads, q = LD.fromModel(P, { girder: 0 }), R = LD.compute(q.b, q.p);
      if (!R.errors.length) { app = appOf(R); if (Math.abs(app.Wd - deck.Wd) > 0.01) { warnings.push('The loads cross-section deck width differs from the framing: appurtenances not drawn.'); app = null; } }
      else warnings.push(`Appurtenances not drawn: ${R.errors.join(' ')}`); } catch (e) { warnings.push(`Appurtenances not drawn (${e.message}).`); } }
    const cf = P.crossframes || (M ? M.defaultCrossframes() : {}), CFm = window.SBDCrossframes;
    const dia = CFm && CFm.cfDiaOn(cf) ? { int: CFm.cfDiaSec(cf.dia), end: CFm.cfDiaSec(CFm.cfDiaEnd(cf.dia)), gap: CFm.cfDiaGap(cf.dia) } : null;
    if (dia && CFm.diaCope && (CFm.cfDiaCopeOn(cf.dia) || CFm.cfDiaCopeOn(CFm.cfDiaEnd(cf.dia)))) { try { const I = CFm.inputsOf(P, {}), cI = CFm.diaCope(I.p, cf.dia), cE = CFm.diaCope(I.p, CFm.cfDiaEnd(cf.dia), dia.end);   // SBCOPE: the coped ends (the 3D view)
      if (cI && !cI.bad) dia.copeI = cI; if (cE && !cE.bad) dia.copeE = cE; } catch (e) { /* drawn uncoped */ } }
    const GR = (M && M.GRADES) || {}, mt = (P.materials || {}).steel || {};
    return { errors: [], warnings, nb, ys: FR.ys.slice(), sup: sup.slice(), spans: m.spans.slice(), skews: m.skews.slice(), cont: m.cont, splices: m.splices.slice(), FR, frames: FR.frames, orient: FR.orient,
      girders, deck, app, xs, cf: { type: cf.type || 'X', h: nm(cf.h), dia }, stf: st, mat: { top: mt.top, bot: mt.bot, web: mt.web, fc: ((P.materials || {}).concrete || {}).fc, GR }, P };
  }

  /* ---------- helpers (GirderDetail dxfTable, dxfNotes, dxfTag) ---------- */
  function table(D, l, x, y, cols, rows, title) {
    const h = D.h, ch = TH(D, h * 0.8), rh = 1.5 * h; let yy = y;   // CAD-4: TH, the text height as drawn (the sheets' floor)
    const w = cols.map((c, i) => Math.max(String(c).length, ...rows.map(r => String(r[i] == null ? '' : r[i]).length)) * ch * 0.95 + 2 * ch), W = w.reduce((a, b) => a + b, 0), xs = [x];
    // CAD-4 (2026-12-13): on the paper D sheets (D.th) a title wider than the table is wrapped to the table's width (not under 30 h)
    let TL = title ? [title] : []; if (title && D.th && txW(title, h) > Math.max(W, 30 * h)) { const ww = Math.max(W, 30 * h); TL = []; let cur = ''; X_().str(title).split(' ').forEach(wd => { if (cur && txW(cur + ' ' + wd, h) > ww) { TL.push(cur); cur = wd; } else cur = cur ? cur + ' ' + wd : wd; }); if (cur) TL.push(cur); }
    TL.forEach((s, i) => { D.text(l, x, yy, h, s); yy -= (i < TL.length - 1 ? 1.3 : 1.7) * h; });
    w.forEach(v => xs.push(xs[xs.length - 1] + v));
    const top = yy + 0.2 * h; D.line(l, x, top, x + W, top); const hy = yy - rh; cols.forEach((c, i) => D.text(l, xs[i] + ch * 0.6, yy - 1.05 * h, ch, c)); D.line(l, x, hy, x + W, hy);
    rows.forEach((r, j) => { const ry = hy - (j + 1) * rh; r.forEach((c, i) => D.text(l, xs[i] + ch * 0.6, ry + 0.45 * h, ch, c == null ? '' : c)); D.line(l, x, ry, x + W, ry); });
    const bot = hy - rows.length * rh; xs.forEach(xv => D.line(l, xv, top, xv, bot));
    return { w: Math.max(W, ...TL.map(s => X_().str(s).length * h * 0.95)), y: bot - 1.2 * h };
  }
  function notes(D, l, x, y, title, lines, wchars) {
    const h = D.h; wchars = wchars || 70; D.text(l, x, y, h, title); let yy = y - 1.8 * h;
    lines.forEach((s, i) => { const words = X_().str(s).split(' '), out = []; let cur = '';
      words.forEach(w => { if ((cur + ' ' + w).trim().length > wchars) { out.push(cur.trim()); cur = w; } else cur += ' ' + w; }); out.push(cur.trim());
      out.forEach((ln, j) => { D.text(l, x + (j ? 2.2 * h : 0), yy, h * 0.8, j ? ln : `${i + 1}. ${ln}`); yy -= 1.35 * h; }); yy -= 0.3 * h; });
    return yy;
  }
  /* LDRA (2026-12-02, engineer: "none of those leaders have arrows at the end"): arrow(D, l, tip, from, o) draws a filled arrowhead (a
     SOLID triangle) at tip, pointing along the leader from `from` toward tip: 0.75 hh long, 0.3 hh wide each side of the leader (hh = o.h,
     default D.h, the drawing's text height, so it plots the same size at every scale); never longer than the leader itself; opaque in the
     preview. The dimensions of every Steel Bridge drawing get the same arrowheads (SharedDxf drawing({ dimArrows: true })). Display only. */
  function arrow(D, l, tip, from, o) {
    const hh = (o && o.h) || D.h, dx = tip[0] - from[0], dy = tip[1] - from[1], L = Math.hypot(dx, dy); if (!(L > 1e-9)) return;
    const len = Math.min(0.75 * hh, L), w = 0.3 * hh * len / (0.75 * hh), ux = dx / L, uy = dy / L, bx = tip[0] - ux * len, by = tip[1] - uy * len;
    D.solid(l, [[tip[0], tip[1]], [bx - uy * w, by + ux * w], [bx + uy * w, by - ux * w]], { opaque: true });
  }
  /* LDRO (2026-12-02, engineer: no leader may start in or cross a text): o (optional; the girder elevation) = { S: the scene of the drawing so far
     (fit.scene), y0, y1: the band the tag must stay in, ys: other points of the same part, up its height, the arrow may point at instead of
     y (same x) }. With o, the tag stays where it was (4 h out along (dx, dy)) when its leader crosses no text and its circle and note overlap
     no text; otherwise it goes to the first of the diagonal places 4 h to 9 h out (the given direction first, then the other three; from y,
     then each of o.ys) where they also cross no line, else the first where they cross no text; where there is none, where it was. The tag's
     boxes and leader are added to o.S. Without o: as before. Display only. */
  function tag(D, l, x, y, t, note, dx, dy, o) {
    dx = dx == null ? 1 : dx; dy = dy == null ? 1 : dy; const h = D.h, r = 1.1 * h;
    let m = 4;
    if (o && o.S) {
      const cand = (sx, sy, mm, ty) => { const cx = x + sx * mm * h, cy = ty + sy * mm * h, C = [cx - r, cy - r, cx + r, cy + r], N = note ? txBox(note, cx + sx * (r + 0.6 * h), cy - 0.4 * h, h * 0.75, sx < 0 ? 2 : 0) : null;
        const bx = N ? [C, N] : [C], sg = [[[x, ty], [cx - sx * r * 0.7, cy - sy * r * 0.7]]], inBand = bx.every(B => B[1] >= o.y0 && B[3] <= o.y1);
        return { sx, sy, mm, ty, bx, sg, txt: inBand && clearOf({ boxes: o.S.boxes, segs: [] }, bx, sg, [], 0), all: inBand && clearOf(o.S, bx, sg, [], 0) }; };
      let pick = cand(dx, dy, 4, y);
      // VEXEL: with o.m1 (a deep, exaggerated girder) the first place must cross no line either
      if (!pick.txt || (o.m1 && !pick.all)) { const cs = []; for (const ty of [y, ...(o.ys || [])]) for (const [sx, sy] of [[dx, dy], [-dx, dy], [dx, -dy], [-dx, -dy]]) for (let mm = o.m0 || 4; mm <= (o.m1 || 9); mm += 0.5) cs.push(cand(sx, sy, mm, ty));   // VEXEL: o.m1, the farthest place (default 9 h)
        pick = cs.find(c => c.all) || cs.find(c => c.txt) || pick; }
      dx = pick.sx; dy = pick.sy; m = pick.mm; y = pick.ty; sceneAdd(o.S, pick.bx, pick.sg);
    }
    const cx = x + dx * m * h, cy = y + dy * m * h;
    D.line(l, x, y, cx - dx * r * 0.7, cy - dy * r * 0.7); arrow(D, l, [x, y], [cx, cy]); D.circle(l, cx, cy, r); D.text(l, cx, cy - 0.45 * h, h * 0.9, t, 1);
    if (note) D.text(l, cx + dx * (r + 0.6 * h), cy - 0.4 * h, h * 0.75, note, dx < 0 ? 2 : 0);
  }
  /* ---------- SFIL (2026-12-02, engineer request, approved from mockups): section fills ----------
     The project setting drawings.fill ('off' | 'color' | 'hatch' | 'both'; absent or any other value: 'color', the engineer's default for new
     and existing projects; Settings › Detailing standards › Drawings). Display and export only: nothing computed changes.
     Filled: every closed outline drawn with a continuous linetype (a hidden outline, e.g. the integral wearing surface, is not filled) on the
     layers S-DECK (the slab; concrete), S-DECK-BARR, -CURB, -SDWK, -MEDN (barriers, curbs, sidewalks, medians) and S-GRDR (steel plates) inside
     a fill scope (fills.scope: the typical cross-section, the girder section sheet, the field splice, cross-frame / diaphragm, deck overhang
     and shear connector details), and the polygons given to fills.poly (the haunch between each top flange's top and the deck's bottom, the
     overhang deck), which are drawn as lines only:
       color  concrete #8f9aa5, barriers etc. #b9935a, steel #2f6db3, 50 % opacity (screen and printed sheets);
       hatch  concrete and barriers: stipple (scattered dots and small open triangles, as AutoCAD AR-CONC); steel solid dark (#222);
       both   concrete and barriers: the colour at 30 % under the stipple; steel solid blue at 85 %;
       off    outlines only (the drawings as before the setting, entity for entity).
     DXF (R12: no transparency, no HATCH entity): the fills are SOLID entities (a polygon triangulated: one 4-corner SOLID for a convex
     quadrilateral, else ear-clipped triangles; a concave barrier outline is handled) on their own layers, <layer>-FILL (ACI 8 gray, 43 tan,
     152 blue), opaque in CAD (freeze the layers or set their transparency there); the stipple as CIRCLE dots and closed POLYLINE triangles,
     each wholly inside its polygon, on <layer>-HATCH (ACI 7; steel's dark solid: ACI 250). Every fill and hatch entity is put at the start of its
     fill scope (the entity list of the view or detail; a scope inside another starts its own) and drawn first in the preview (SharedDxf bg
     entities): behind the outlines, the rebar, the text and the dimensions in the DXF and on screen; a mark taken at the start of a scope
     (the view's i0, a detail moved by D.move) still holds its fills; the layout of every label is unchanged (fit.scene skips them). */
  const FILL_MODES = ['off', 'color', 'hatch', 'both'];
  const fillMode = P => { const v = P && P.drawings && P.drawings.fill; return FILL_MODES.includes(v) ? v : 'color'; };
  const FILL_KIND = { conc: { c: '#8f9aa5', aci: 8 }, app: { c: '#b9935a', aci: 43 }, steel: { c: '#2f6db3', aci: 152 } };
  /* the kind of a layer (its name without the drawing's prefix): conc, app, steel or null (not filled) */
  const fillKind = (D, l) => { const n = String(l).slice(D.px.length); return /(^|-)DECK$/.test(n) ? 'conc' : /(^|-)DECK-(BARR|CURB|SDWK|MEDN)$/.test(n) ? 'app' : /(^|-)GRDR$/.test(n) ? 'steel' : null; };
  const pArea = P => { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  /* the polygon cleaned: no repeated point (nor the first repeated at the end), no collinear point, counterclockwise; null when degenerate */
  function cleanPoly(pts) {
    const P = pts.map(p => [+p[0], +p[1]]).filter((p, i, a) => !(i && Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) < 1e-9));
    while (P.length > 1 && Math.hypot(P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]) < 1e-9) P.pop();
    const sz = Math.max(1e-9, ...P.map(p => Math.abs(p[0])), ...P.map(p => Math.abs(p[1])));
    for (let k = 0; k < P.length && P.length > 2;) { const a = P[(k + P.length - 1) % P.length], b = P[k], c = P[(k + 1) % P.length]; if (Math.abs(cross(a, b, c)) <= 1e-12 * sz * sz) { P.splice(k, 1); k = 0; } else k++; }
    if (P.length < 3 || Math.abs(pArea(P)) < 1e-9) return null;
    return pArea(P) < 0 ? P.reverse() : P;
  }
  const inTri = (p, a, b, c) => cross(a, b, p) >= -1e-12 && cross(b, c, p) >= -1e-12 && cross(c, a, p) >= -1e-12;
  /* triangulate(P): a counterclockwise polygon as SOLID corner lists: itself where it is a triangle or a convex quadrilateral, else
     ear-clipped triangles (concave outlines included) */
  function triangulate(P) {
    const n = P.length, convex = P.every((b, k) => cross(P[(k + n - 1) % n], b, P[(k + 1) % n]) > 0);
    if (n === 3 || (n === 4 && convex)) return [P];
    const V = P.slice(), out = []; let guard = 0;
    while (V.length > 3 && guard++ < 10000) { let cut = false;
      for (let k = 0; k < V.length; k++) { const a = V[(k + V.length - 1) % V.length], b = V[k], c = V[(k + 1) % V.length];
        if (cross(a, b, c) <= 1e-12) continue;
        if (V.some(p => p !== a && p !== b && p !== c && inTri(p, a, b, c))) continue;
        out.push([a, b, c]); V.splice(k, 1); cut = true; break; }
      if (!cut) break; }
    if (V.length === 3) out.push(V);
    return out;
  }
  /* the stipple (SFIL): shared/section-fill.js (window.SharedSectionFill, PSFIL 2026-12-10: moved there unchanged; with no holes it draws
     the same entities in the same order as the copy that was here). stipple(D, l, P): AR-CONC-like dots and small open triangles inside
     polygon P at the plotted size of D.k */
  const stipple = (D, l, P) => window.SharedSectionFill.stipple(D, l, P);
  /* fillPoly(D, l, pts): the fill of polygon pts drawn on layer l (a DECK / appurtenance / GRDR layer) in D's mode */
  function fillPoly(D, l, pts) {
    const kind = fillKind(D, l), mode = D.fillMode; if (!kind || !mode || mode === 'off') return;
    const P = cleanPoly(pts); if (!P) return;
    const n0 = D.E.length; fillDraw(D, l, kind, mode, P);
    // the new entities moved to the start of the innermost fill scope (after the fills already there): behind everything the scope draws,
    // in the DXF (entity order) and the preview; the entities of the scope keep their order
    const at = D.fillAt[D.fillAt.length - 1], add = D.E.splice(n0); D.E.splice(at, 0, ...add); D.fillAt[D.fillAt.length - 1] = at + add.length;
  }
  function fillDraw(D, l, kind, mode, P) {
    const base = String(l).slice(D.px.length), K = FILL_KIND[kind];
    const solid = (lay, color, opacity) => triangulate(P).forEach((T, i) => D.solid(lay, T, i ? { bg: true, color, opacity, noPreview: true } : { bg: true, color, opacity, poly: P }));
    if (kind === 'steel') { if (mode === 'hatch') solid(D.layer(base + '-HATCH', 250), '#222', 1); else solid(D.layer(base + '-FILL', K.aci), K.c, mode === 'both' ? 0.85 : 0.5); return; }
    if (mode !== 'hatch') solid(D.layer(base + '-FILL', K.aci), K.c, mode === 'both' ? 0.3 : 0.5);
    if (mode !== 'color') stipple(D, D.layer(base + '-HATCH', 7), P);
  }
  /* attach(D, mode): D fills its closed outlines in a fill scope ('off': D is left as it is) */
  function fillAttach(D, mode) {
    if (!FILL_MODES.includes(mode) || mode === 'off') return D;
    D.fillMode = mode; D.fillOn = 0; D.fillAt = []; const pl0 = D.pline;
    D.pline = (l, pts, closed, lt, o) => { pl0(l, pts, closed, lt, o); if (D.fillOn > 0 && closed && !(o && o.bg) && (!lt || lt === 'CONTINUOUS') && (D.L[l] || {}).lt === 'CONTINUOUS') fillPoly(D, l, pts); };
    return D;
  }
  /* scope(D, fn): fn() with D's closed outlines filled (a drawing without fills: fn() alone) */
  const fillScope = (D, fn) => { if (!D.fillMode) return fn(); D.fillOn++; D.fillAt.push(D.E.length); try { return fn(); } finally { D.fillOn--; D.fillAt.pop(); } };
  /* poly(D, l, pts): a fill without an outline of its own (the haunch: lines only), in a fill scope */
  const fillOnly = (D, l, pts) => { if (D.fillMode && D.fillOn > 0) fillPoly(D, l, pts); };
  const fills = { MODES: FILL_MODES, modeOf: fillMode, kindOf: fillKind, attach: fillAttach, scope: fillScope, poly: fillOnly, triangulate, cleanPoly };
  const segAt = (segs, s) => segs.find(q => s >= q.s0 - 1e-9 && s <= q.s1 + 1e-9) || segs[segs.length - 1];
  const rlNm = s => (window.SBDRolled ? window.SBDRolled.label(s) : '');   // ROLL (2026-11-23): the shape name of a rolled segment ('' for a plate segment): the labels name the shape
  /* the field splice design (engine/splices.js girder(), Field splices tab) of splice k of girder g; RS = SBDSheets.results() (the results
     of g's plate girder); null when not calculated or not designed (SB2-DW5) */
  function splR(RS, g, k) {
    const r = RS && RS.pg && RS.pg[g.pg], L = r && r.spl && r.spl.list; if (!L) return null;
    const x = (g.splX || [])[k], q = L.find(s => x != null && Math.abs(s.x - x) < 1e-6) || null;
    return q && q.R && q.R.fl && !(q.R.errors && q.R.errors.length) ? q.R : null;
  }
  /* splice plates and bolts on the elevation (SB2-DW5): outer flange plates (inner plates hidden), the bolt rows of the flanges as ticks,
     the web plate with every web bolt; centered on the splice station xc; vertical exaggeration v */
  function splElev(D, R, xc, yB, sL, sR, v, h) {
    if (!R) return; const lp = D.layer('SPLC-PLAT', 1), lb = D.layer('BOLT', 2), hid = D.ltype('HIDDEN'), F = R.fl, W = R.web, gap = R.gap, rb = (R.bolt.dh || 1) / 2;
    const Dw = R.D * v, tT = Math.max(sL.topT, sR.topT) * v, tB = Math.max(sL.botT, sR.botT) * v, yTo = yB + Dw + tT + F.top.to * v, yBo = yB - tB - F.bot.to * v;
    D.rect(lp, xc - F.top.Lpl / 2, yB + Dw + tT, xc + F.top.Lpl / 2, yTo); D.rect(lp, xc - F.bot.Lpl / 2, yBo, xc + F.bot.Lpl / 2, yB - tB);
    if (F.top.inner) D.rect(lp, xc - F.top.Lpl / 2, yB + Dw - F.top.ti * v, xc + F.top.Lpl / 2, yB + Dw, hid);
    if (F.bot.inner) D.rect(lp, xc - F.bot.Lpl / 2, yB, xc + F.bot.Lpl / 2, yB + F.bot.ti * v, hid);
    [['top', yTo, 1], ['bot', yBo, -1]].forEach(([k, y, s]) => { const f = F[k];
      for (const sd of [-1, 1]) for (let r = 0; r < f.nr; r++) { const x = xc + sd * (gap / 2 + f.ef + r * f.s); D.line(lb, x, y, x, y + s * 0.6 * h); } });
    const wpL = gap + 2 * (W.ew + (W.ncw - 1) * W.sh + W.ewp), yc = yB + Dw / 2; D.rect(lp, xc - wpL / 2, yc - W.hw * v / 2, xc + wpL / 2, yc + W.hw * v / 2);
    W.bolts.forEach(b => [-1, 1].forEach(sd => D.circle(lb, xc + sd * (gap / 2 + W.xbar) + b.dx, yc + b.dy * v, rb)));
  }
  const bwName = G => (window.SBDCrossframes && G.cf.dia ? 'DIAPHRAGM' : 'CROSS-FRAME');
  const brgType = (G, k) => { const B = ((G.stf || {}).bearing || {}).types || {}; return (k === 0 || k === G.sup.length - 1 ? B.A : B.B) || { np: 1, bt: 7, tp: 0.75, sp: 0 }; };
  const jackMarks = G => (window.SBDJacking && G.P ? window.SBDJacking.marks(G.P) : []);   // SBJACK2: the jacking stiffeners (jack under the girder), one group per bearing line
  const tsType = (G, r) => (((G.stf || {}).transverse || {}).types || {})[r] || { bt: 6, tp: 0.5 };

  /* SBTXT (2026-11-11, engineer: the framing plan sheet had about 18 places where a line ran through a text): placement helpers. A label
     is put at the first of its candidate places where its text box crosses no line and no other text already drawn, and its leader (if
     any) crosses no text. Text boxes: the advance widths of Arial / Helvetica (the font the preview draws with), from 0.1 of the height
     below the baseline to 0.82 above (as tests/engine/overlap.mjs). */
  const AWD = { ' ': 278, '!': 278, '"': 355, '#': 556, '$': 556, '%': 889, '&': 667, "'": 191, '(': 333, ')': 333, '*': 389, '+': 584, ',': 278, '-': 333, '.': 278, '/': 278, ':': 278, ';': 278, '<': 584, '=': 584, '>': 584, '?': 556, '@': 1015,
    A: 667, B: 667, C: 722, D: 722, E: 667, F: 611, G: 778, H: 722, I: 278, J: 500, K: 667, L: 556, M: 833, N: 722, O: 778, P: 667, Q: 778, R: 722, S: 667, T: 611, U: 722, V: 667, W: 944, X: 667, Y: 667, Z: 611, '[': 278, '\\': 278, ']': 278, '^': 469, _: 556, '`': 333,
    a: 556, b: 556, c: 500, d: 556, e: 556, f: 278, g: 556, h: 556, i: 222, j: 222, k: 500, l: 222, m: 833, n: 556, o: 556, p: 556, q: 556, r: 333, s: 500, t: 278, u: 556, v: 500, w: 722, x: 500, y: 500, z: 500, '{': 334, '|': 260, '}': 334, '~': 584 };
  const txW = (s, hh) => { hh = Math.max(hh, TF.v); let w = 0; for (const c of X_().str(s).replace(/%%[dcp]/g, 'o')) w += AWD[c] != null ? AWD[c] : (/\d/.test(c) ? 556 : 600); return w / 1000 * hh; };
  /* the box [x0, y0, x1, y1] of a text (j: 0 left, 1 centre, 2 right; rot in degrees: the box around the turned text) */
  function txBox(s, x, y, hh, j, rot) {
    hh = Math.max(hh, TF.v);   // CAD-4: the height the text is drawn at (the paper D floor)
    const w = txW(s, hh), r = (rot || 0) * Math.PI / 180, c = Math.cos(r), sn = Math.sin(r), sh = j === 2 ? -w : j === 1 ? -w / 2 : 0;
    const P = [[sh, -0.1 * hh], [sh + w, -0.1 * hh], [sh + w, 0.82 * hh], [sh, 0.82 * hh]].map(([u, v]) => [x + u * c - v * sn, y + u * sn + v * c]);
    return [Math.min(...P.map(p => p[0])), Math.min(...P.map(p => p[1])), Math.max(...P.map(p => p[0])), Math.max(...P.map(p => p[1]))];
  }
  /* the lines (segments) and text boxes of the entities i0.. of D (dimensions as their lines and text; circles as their square) */
  function scene(D, i0) {
    const segs = [], boxes = [];
    D.E.slice(i0).forEach(e => {
      if (e.bg) return;   // SFIL: a section fill or hatch (behind everything) is no obstacle: every label placed as before
      if (e.t === 'TEXT') { if (String(e.s).trim()) boxes.push(txBox(e.s, e.pts[0][0], e.pts[0][1], e.hh, e.j, e.rot)); }
      else if (e.t === 'LINE') segs.push(e.pts);
      else if (e.t === 'PL') { const n = e.pts.length; for (let i = 0; i < (e.closed ? n : n - 1); i++) segs.push([e.pts[i], e.pts[(i + 1) % n]]); }
      else if (e.t === 'CIRCLE') { const [x, y] = e.pts[0], r = e.r; boxes.push([x - r, y - r, x + r, y + r]); }
      else if (e.t === 'DIM') { const Q = X_().dimGeo(e); Q.g.forEach(q => { if (q.t === 'TEXT') { if (String(q.s).trim()) boxes.push(txBox(q.s, q.pts[0][0], q.pts[0][1], q.hh, q.j, q.rot)); } else if (q.t === 'LINE') segs.push(q.pts); });
        if (Q.x) for (let i = 0; i + 1 < Q.x.length; i += 2) segs.push([Q.x[i], Q.x[i + 1]]); }   // LDRA: with arrowheads, the ticks' places still (so every label is placed as before)
    });
    return { segs, boxes };
  }
  const bHit = (A, B) => A[0] < B[2] && A[2] > B[0] && A[1] < B[3] && A[3] > B[1];
  /* does the segment [a, b] enter the box B (Liang-Barsky clip)? */
  function sHit([a, b], B) {
    if ((a[0] < B[0] && b[0] < B[0]) || (a[0] > B[2] && b[0] > B[2]) || (a[1] < B[1] && b[1] < B[1]) || (a[1] > B[3] && b[1] > B[3])) return false;   // SBSET: wholly on one side (the same answer, sooner)
    let t0 = 0, t1 = 1; const dx = b[0] - a[0], dy = b[1] - a[1];
    for (const [p, q] of [[-dx, a[0] - B[0]], [dx, B[2] - a[0]], [-dy, a[1] - B[1]], [dy, B[3] - a[1]]]) {
      if (Math.abs(p) < 1e-12) { if (q < 0) return false; continue; }
      const t = q / p; if (p < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; } }
    return t1 > t0;
  }
  /* is a candidate clear: its boxes cross no line or text of S (boxes grown by pad), its lines cross no text of S or of its own boxes (own: the
     boxes its lines must not enter) */
  const clearOf = (S, bx, sg, own, pad) => bx.every(B => { const Q = [B[0] - pad, B[1] - pad, B[2] + pad, B[3] + pad]; return !S.boxes.some(q => bHit(Q, q)) && !S.segs.some(s => sHit(s, Q)); })
    && sg.every(s => !S.boxes.some(q => sHit(s, q)) && !(own || []).some(q => sHit(s, q)));
  const sceneAdd = (S, bx, sg) => { S.boxes.push(...bx); S.segs.push(...sg); };

  /* ---------- 1: framing plan (GirderDetail dxfPlan) ----------
     SBFLIP (2026-11-10, engineer): G1 at the top, G_nb at the bottom, stations increasing to the right, as the screen plan, the 3D view and
     the cross-section: the plan is mirrored about the bridge axis, Y(y) = (y_nb − y)·12 (G1 at y = y_nb·12, G_nb at 0). The x of every point
     is unchanged, so a + skew still puts the G_nb (lower) end of a support line ahead-station. Text is placed, never mirrored; the
     annotations along G1 (its cross-frame chain, the spans, the support labels) are above the plan, those along G_nb (its chain, the
     field splices, the skew labels) below it, and the connection plates, stiffeners, top-flange labels and tags stay on the same side of
     each girder as before (toward the next girder).
     SBTXT (2026-11-11, engineer): no line through a text and no text over a text. The same items, scale and layers; moved:
       - the cross-frame chains along G1 and G_nb and the field-splice chain are laid out by chainFit (as the typical section): a run's text
         that does not fit its run, or that a support line would cross, goes on a row beyond the chain with a leader; the rows above push the
         span dimensions, the support labels and the title up (y_S = max(y_G1 + 6 h, top of the G1 chain + 1.8 h)), the rows below push the
         splice chain, the FS labels and the tables down;
       - the skew labels: below the G_nb chains, in the FS row (or a row lower, or up to 6 h to the side, where that place is taken), on a
         centerline leader from the support line's end (they were at the line's end, on the G_nb chain);
       - the cross-frame tags (X intermediate, E end) above the plan, between the span dimensions and the support labels, the leader from
         the middle of a bay-1 cross-frame (they were in bay 1 and the next bays, on the cross-frames and the girder-spacing dimensions);
       - the top-flange labels: along their plate segment, in bay 1 under G1 or else just above G1, where no cross-frame, stiffener or support
         line crosses them (they were at the middle of each segment).
     Without the tables (opt.noTables, the paper-B sheet: SBDSheets puts them on the next sheet); planTables(G) gives them. */
  function planTables(G) {
    const X = x => x * 12, BW = bwName(G);
    return [{ title: 'GIRDER LENGTHS ALONG GIRDER CL (CL BRG. TO CL BRG.)' + (G.splices.length ? ' AND FIELD SPLICE LOCATIONS' : ''), cols: ['GIRDER', ...G.spans.map((_, k) => `SPAN ${k + 1}`), 'TOTAL', ...G.splices.map((_, k) => `FS${k + 1} FROM BRG.`), BW === 'DIAPHRAGM' ? 'INT. DIAPHRAGMS' : 'INT. X-FRAMES'],
      rows: G.girders.map(g => [g.label, ...G.spans.map((_, k) => dFI(X(g.bear[k + 1] - g.bear[k]))), dFI(X(g.bear[g.bear.length - 1] - g.bear[0])), ...g.spl.map(s => dFI(X(s - g.bear[0]))), String(g.cps.length)]) },
    { title: `${BW} LOCATIONS`, cols: ['GIRDER', `INTERMEDIATE ${BW} LOCATIONS FROM CL BRG. ABUT. 1, ALONG GIRDER`],
      rows: G.girders.flatMap(g => { const L = g.cps.map(q => dFI(X(q.s - g.bear[0]))), out = []; for (let i = 0; i < Math.max(1, L.length); i += 12) out.push([i ? '' : g.label, L.slice(i, i + 12).join(', ')]); return out; }) }];
  }
  function plan(G, D, opt) {
    opt = opt || {};
    const FR = G.FR, nb = G.nb, wid = G.ys[nb - 1], Lx = Math.max(...G.girders.map(g => g.x0 + g.bear[g.bear.length - 1])) - Math.min(...G.girders.map(g => g.x0));
    D.k = opt.k || scaleFor(Lx * 12 * 1.15, 30); D.h = (D.txt0 || TXT) * D.k; const h = D.h, i0 = D.mark();
    const ly = { g: D.layer('GRDR', 5), b: D.layer('BRNG-CNTR', 8), x: D.layer('XFRM', 3), xe: D.layer('XFRM-END', 6), s: D.layer('SPLC', 1), d: D.layer('DIMS', 7), t: D.layer('ANNO-TEXT', 7), tb: D.layer('TABL', 7) };
    const cl = D.ltype('CENTER'), X = x => x * 12, Y = y => (wid - y) * 12, yT = Y(G.ys[0]), yB = Y(wid), sup = G.sup, BW = bwName(G);   // SBFLIP: yT = G1 (top), yB = G_nb (bottom)
    // support lines, run on 3 h past G1 (at) and G_nb (ab) along the line (true skew)
    const SL = sup.map((xs, k) => { const ax = X(FR.xb(k, 0)), ay = yT, bx = X(FR.xb(k, nb - 1)), by = yB, L = Math.hypot(bx - ax, by - ay) || 1, ux = (bx - ax) / L, uy = (by - ay) / L, ex = 3 * h;
      return { bx, at: [ax - ux * ex, ay - uy * ex], ab: [bx + ux * ex, by + uy * ex] }; });
    SL.forEach(s => D.line(ly.b, s.at[0], s.at[1], s.ab[0], s.ab[1], cl));
    FR.frames.forEach(f => D.line(f.type === 'sup' ? ly.xe : ly.x, X(f.xa), Y(G.ys[f.bay]), X(f.xc), Y(G.ys[f.bay + 1])));
    // RIDOT stepped (GirderDetail 2026-10-19): CL roadway, W.P.s, the intermediate lines parallel to CL of bearings, spacing along CL roadway
    const stepped = FR.orient && FR.orient.some(o => o.stp);
    if (stepped) { const yc = Y(FR.yc), lxl = D.layer('XFRM-LINE', 3);
      D.line(ly.b, X(sup[0]) - 6 * h, yc, X(sup[sup.length - 1]) + 6 * h, yc, cl); D.text(ly.t, X(sup[sup.length - 1]) + 7 * h, yc - h / 2, h, 'CL ROADWAY');
      sup.forEach((x, k) => k ? D.text(ly.t, X(x) + 0.6 * h, yc - 1.8 * h, h * 0.8, 'W.P.') : D.text(ly.t, X(x) - 0.8 * h, yc - 1.8 * h, h * 0.8, 'W.P.', 2));   // SBSHT: at the first bearing left of the girder's end (was on its flange)
      FR.orient.forEach(o => { if (!o.stp) return; const k = o.k, Lc = o.stp.Lc, at = (t, i) => { const f = t / Lc; return (1 - f) * FR.xb(k, i) + f * FR.xb(k + 1, i); };
        o.stp.ln.forEach(t => D.line(lxl, X(at(t, 0)), Y(G.ys[0]), X(at(t, nb - 1)), Y(G.ys[nb - 1]), cl));
        D.chainH(ly.d, [sup[k], ...o.stp.ln.map(t => sup[k] + t), sup[k + 1]].map(X), yc + 2 * h, yc); }); }
    const lf = D.layer('GRDR-FLNG', 5), lst = D.layer('GRDR-STIF', 30), lbr = D.layer('BRNG', 8), gcl = D.layer('GRDR-CNTR', 8), cp = tsType(G, 'B'), ts = tsType(G, 'A');
    const gSt = D.pB && G.nb > 1 && Math.min(...G.girders.slice(1).map((g, j) => Math.abs(Y(g.y) - Y(G.girders[j].y)))) < 1.3 * h ? Math.max(...G.girders.map(g => txW(g.label, h))) + 1.5 * h : 0;   // CAD-5: paper B, girders closer than 1.3 text heights: every second girder's label further right, in line with its girder
    const jks = jackMarks(G);
    G.girders.forEach((g, i) => { const gy = Y(g.y), S = g.segs;
      S.forEach((s, k) => { const x0 = X(g.x0 + s.s0), x1 = X(g.x0 + s.s1), hb = s.topB / 2; D.line(lf, x0, gy - hb, x1, gy - hb); D.line(lf, x0, gy + hb, x1, gy + hb);
        const bj = k ? Math.max(hb, S[k - 1].topB / 2) : hb; D.line(lf, x0, gy - bj, x0, gy + bj); if (k === S.length - 1) D.line(lf, x1, gy - hb, x1, gy + hb); });
      g.cps.forEach(q => { const x = X(g.x0 + q.s); D.rect(lst, x - cp.tp / 2, gy, x + cp.tp / 2, gy - q.side * (cp.bt + 0.3)); });   // SBFLIP: G(i+1) is below
      g.bear.forEach((b, k) => { const bs = brgType(G, k), xc = X(g.x0 + b), sp = +bs.sp || 0, np = Math.max(1, Math.round(+bs.np || 1)), grp = (np - 1) * sp;
        for (let q = 0; q < np; q++) { const x = xc - grp / 2 + q * sp; [-1, 1].forEach(sg => D.rect(lst, x - bs.tp / 2, gy, x + bs.tp / 2, gy + sg * (bs.bt + 0.3))); }
        D.rect(lbr, xc - 0.6 * h, gy - 0.6 * h, xc + 0.6 * h, gy + 0.6 * h); });
      jks.forEach(m => { const xc = X(g.x0 + g.bear[m.k] + m.dx); for (let q = 0; q < m.t.np; q++) { const x = xc + (q - (m.t.np - 1) / 2) * m.t.sp; [-1, 1].forEach(sg => D.rect(lst, x - m.t.tp / 2, gy, x + m.t.tp / 2, gy + sg * (m.t.bt + 0.3))); } });   // SBJACK2
      const sg = i === 0 ? -1 : 1; g.stiff.forEach(s => D.rect(lst, X(g.x0 + s) - ts.tp / 2, gy, X(g.x0 + s) + ts.tp / 2, gy + sg * (ts.bt + 0.3)));
      D.line(gcl, X(g.x0), gy, X(g.x0 + g.bear[g.bear.length - 1]), gy, cl); D.text(ly.t, X(g.x0 + g.bear[g.bear.length - 1]) + 2 * h + (i % 2 ? gSt : 0), gy - h / 2 + (FR.orient && FR.orient.some(o => o.stp) && Math.abs(gy - Y(FR.yc)) < h ? h : 0), h, g.label);   // SBSHT: over the CL roadway line where the girder is on it
      g.spl.forEach(s => D.line(ly.s, X(g.x0 + s), gy - h * 0.8, X(g.x0 + s), gy + h * 0.8));
      g.spl.forEach((s, k) => { const R = splR(opt.RS, g, k); if (R) D.rect(D.layer('SPLC-PLAT', 1), X(g.x0 + s) - R.fl.top.Lpl / 2, gy - R.fl.top.bo / 2, X(g.x0 + s) + R.fl.top.Lpl / 2, gy + R.fl.top.bo / 2); }); });
    // dimensions: girder spacing, cross-frames along G1 and Gn, splices along Gn, spans along G1
    const xMin = Math.min(...sup.map((_, k) => Math.min(X(FR.xb(k, 0)), X(FR.xb(k, nb - 1))))), g0 = G.girders[0], gN = G.girders[nb - 1];
    D.chainV(ly.d, G.ys.map(Y), xMin - 4 * h, X(g0.x0) - h, { name: (a, b, n) => n === nb - 1 ? 'TOTAL' : '' }); D.dimV(ly.d, yB, yT, xMin - 8 * h, null, '<> CL-CL EXT. GIRDERS');   // SBDLBL (2026-12-03): the girder-spacing note says TOTAL (was 'W_cc'), the dimension beside it names the run
    const xr = D.pB ? [xMin, Math.max(Math.max(...sup.map((_, k) => Math.max(X(FR.xb(k, 0)), X(FR.xb(k, nb - 1))))), xMin - 14 * h - tW(`INTERMEDIATE ${BW}`, 0.75 * h) + 14.5 * D.k)] : null;   // CAD-5: paper B, the chain texts that do not fit their run kept right of the plan's start (clear of the CL-CL dimension) and, where they can be, within the sheet's 14.75 in less the room left of the plan (the dimensions and the cross-frame tag)
    const vT = SL.map(s => s.at[0]), vB = SL.map(s => s.ab[0]), dB = SL.map(s => [Math.min(s.bx, s.ab[0]), Math.max(s.bx, s.ab[0])]);   // the support lines' leaders above G1 and below G_nb; their runs past G_nb
    const C1 = chainFit(D, ly.d, [...g0.bear.map(b => [X(g0.x0 + b), yT]), ...g0.cps.filter(q => q.side > 0).map(q => [X(g0.x0 + q.s), yT])], yT + 3 * h, 1, { obst: [...vT, ...g0.bear.map(b => X(g0.x0 + b))], r0: 1.75, strict: true, xr });
    const yS = Math.max(yT + 6 * h, C1.edge + 1.8 * h);
    G.spans.forEach((_, k) => D.dimH(ly.d, X(g0.x0 + g0.bear[k]), X(g0.x0 + g0.bear[k + 1]), yS, yT, `SPAN ${k + 1} = <> (G1)`));
    SL.forEach((s, k) => { D.line(ly.b, s.at[0], s.at[1], s.at[0], yS + 4 * h, cl); D.text(ly.t, s.at[0], yS + 4.6 * h, h, k === 0 ? 'CL BRG. ABUT. 1' : k === sup.length - 1 ? 'CL BRG. ABUT. 2' : `CL PIER ${k}`, 1); });
    /* MDSTY phase 4 (2026-12-10): the chain under G_nb at least half its widest top flange plus 2 h below its line (its text, above the
       dimension line, ran into the flange's edge line at 1/4" = 1'-0" and larger scales); 3 h as before where that is lower */
    const yC2 = yB - Math.max(3 * h, Math.max(0, ...gN.segs.map(q => +q.topB || 0)) / 2 + 2 * h);
    const C2 = chainFit(D, ly.d, [...gN.bear.map(b => [X(gN.x0 + b), yB]), ...gN.cps.filter(q => q.side < 0).map(q => [X(gN.x0 + q.s), yB])], yC2, -1, { strict: true, xr, obst: [...vB, ...dB, ...(gN.spl.length ? [gN.bear[0], ...gN.spl, gN.bear[gN.bear.length - 1]].map(v => X(gN.x0 + v)) : [])] });
    let yLo = C2.edge;
    if (gN.spl.length) yLo = chainFit(D, ly.d, [[X(gN.x0 + gN.bear[0]), yB], ...gN.spl.map(s => [X(gN.x0 + s), yB]), [X(gN.x0 + gN.bear[gN.bear.length - 1]), yB]], Math.min(yB - 6 * h, C2.edge - 1.8 * h), -1, { obst: vB, strict: true, xr }).edge;
    const yF = yLo - 2 * h; let yEnd = yF;
    gN.spl.forEach((s, k) => D.text(ly.t, X(gN.x0 + s), yF, h * 0.8, `FS${k + 1}`, 1));
    // the labels placed where they are clear (SBTXT)
    const S = scene(D, i0), pad = 0.08 * h;
    // skew labels: on the support line's leader below G_nb, in the FS row or lower
    SL.forEach((s, k) => { const t = `SKEW ${f2(G.skews[k])}%%d`, hh = 0.8 * h, x = s.ab[0];
      let pick = null; for (let r = 0; r < 8 && !pick; r++) for (const dx of [0, 1, -1, 2, -2, 3, -3, 4, -4, 6, -6]) { const xx = x + dx * h, y = yF - 1.4 * h * r, B = txBox(t, xx, y, hh, 1), sg = [[s.ab, [xx, B[3] + 0.25 * h]]]; if (clearOf(S, [B], sg, [], pad)) { pick = { x: xx, y, B, sg }; break; } }
      if (!pick) { const y = yF, B = txBox(t, x, y, hh, 1); pick = { x, y, B, sg: [[s.ab, [x, B[3] + 0.25 * h]]] }; }
      D.line(ly.b, s.ab[0], s.ab[1], pick.x, pick.sg[0][1][1], cl); D.text(ly.t, pick.x, pick.y, hh, t, 1); sceneAdd(S, [pick.B], pick.sg); yEnd = Math.min(yEnd, pick.y); });
    // top-flange labels of G1: along their segment, under G1 (bay 1) or else above it
    let flOff = 0; g0.segs.forEach(s => { const t = rlNm(s) || `TOP FL. ${frac(s.topB)} x ${frac(s.topT)}`, hh = 0.7 * h, w = txW(t, hh), xa = X(g0.x0 + s.s0) + w / 2 + 0.3 * h, xb = X(g0.x0 + s.s1) - w / 2 - 0.3 * h, xm = X(g0.x0 + (s.s0 + s.s1) / 2), gy = Y(g0.y);
      const xs = [xm]; for (let d = 0.5 * h; xm - d >= xa || xm + d <= xb; d += 0.5 * h) { if (xm - d >= xa) xs.push(xm - d); if (xm + d <= xb) xs.push(xm + d); }
      const ys = [gy - s.topB / 2 - 1.5 * h, gy - s.topB / 2 - 1.1 * h, gy + s.topB / 2 + 0.6 * h, gy + s.topB / 2 + 1.2 * h]; let pick = null;
      for (const y of ys) { for (const x of xs) { const B = txBox(t, x, y, hh, 1); if (clearOf(S, [B], [], [], pad)) { pick = { x, y, B }; break; } } if (pick) break; }
      // else beside the segment with a leader from the middle of the segment's flange edge (the short segments)
      for (let d = 1; d <= 40 && !pick; d++) for (const sd of [1, -1]) { if (pick) break; for (const y of ys) { const x = xm + sd * d * 0.5 * h, B = txBox(t, x, y, hh, 1), up = y > gy, ey = gy + (up ? 1 : -1) * s.topB / 2, sg = [[[xm, ey], [x, up ? B[1] - 0.1 * h : B[3] + 0.1 * h]]];
        if (clearOf(S, [B], sg, [], pad)) { pick = { x, y, B, sg }; break; } } }
      if (!pick && D.pB) for (let d = 0; d <= 60 && !pick; d++) for (const sd of d ? [1, -1] : [1]) { if (pick) break; for (let q = 0; q < 4; q++) {   // CAD-5: paper B, else in the band over the cross-frame chain (under the span dimensions), a leader down to the flange edge
        const y = C1.edge + (0.35 + 1.1 * q) * h, x = xm + sd * d * 0.5 * h, B = txBox(t, x, y, hh, 1), ey = gy + s.topB / 2, xc = Math.min(Math.max(x, X(g0.x0 + s.s0) + 0.5 * h), X(g0.x0 + s.s1) - 0.5 * h), sg = [[[xc, ey], [x, B[1] - 0.1 * h]]];   // the leader from the point of the segment under the label (or its nearer end)
        if (B[3] < yS - 0.2 * h && clearOf(S, [B], sg, [], pad)) { pick = { x, y, B, sg }; break; } } }
      if (!pick && D.pB) { flOff++; return; }   // CAD-5: paper B, a label with no clear place left off (the plan's note then refers to the girder elevations)
      if (!pick) pick = { x: xm, y: ys[0], B: txBox(t, xm, ys[0], hh, 1) };
      if (pick.sg) { D.line(ly.t, pick.sg[0][0][0], pick.sg[0][0][1], pick.sg[0][1][0], pick.sg[0][1][1]); arrow(D, ly.t, pick.sg[0][0], pick.sg[0][1]); }   // LDRA: the arrowhead on the flange edge
      D.text(ly.t, pick.x, pick.y, hh, t, 1); sceneAdd(S, [pick.B], pick.sg || []); });
    // cross-frame tags above the plan (between the span dimensions and the support labels), the leader from a bay-1 cross-frame
    const tagAt = (fs, t, note, dir) => { if (!fs.length) return; const r = 1.1 * h, cy = yS + 2.9 * h, nh = 0.75 * h; let pick = null;
      for (const f of fs) { const fx = X((f.xa + f.xc) / 2), fy = Y((G.ys[0] + G.ys[1]) / 2);
        for (let d = 2; d <= 30 && !pick; d++) for (const sd of [dir, -dir]) for (const nd of [sd, -sd]) { if (pick) break; const cx = fx + sd * d * h, L = Math.hypot(cx - fx, cy - fy), px = cx - (cx - fx) / L * r, py = cy - (cy - fy) / L * r;
          const C = [cx - r, cy - r, cx + r, cy + r], N = txBox(note, cx + nd * (r + 0.6 * h), cy - 0.4 * h, nh, nd < 0 ? 2 : 0), sg = [[[fx, fy], [px, py]]];
          if (clearOf(S, [C, N], sg, [N], pad)) pick = { fx, fy, cx, px, py, nd, C, N, sg }; }
        if (pick) break; }
      if (!pick) { const f = fs[0], fx = X((f.xa + f.xc) / 2), fy = Y((G.ys[0] + G.ys[1]) / 2), cx = fx + dir * 4 * h, L = Math.hypot(cx - fx, cy - fy);
        pick = { fx, fy, cx, px: cx - (cx - fx) / L * r, py: cy - (cy - fy) / L * r, nd: dir, C: [cx - r, cy - r, cx + r, cy + r], N: txBox(note, cx + dir * (r + 0.6 * h), cy - 0.4 * h, nh, dir < 0 ? 2 : 0), sg: [] }; }
      D.line(ly.t, pick.fx, pick.fy, pick.px, pick.py); arrow(D, ly.t, [pick.fx, pick.fy], [pick.px, pick.py]); D.circle(ly.t, pick.cx, cy, r); D.text(ly.t, pick.cx, cy - 0.45 * h, h * 0.9, t, 1);
      D.text(ly.t, pick.cx + pick.nd * (r + 0.6 * h), cy - 0.4 * h, nh, note, pick.nd < 0 ? 2 : 0); sceneAdd(S, [pick.C, pick.N], [[[pick.fx, pick.fy], [pick.px, pick.py]]]); };
    if (nb > 1) { tagAt(FR.frames.filter(q => q.type !== 'sup' && q.bay === 0), 'X', `INTERMEDIATE ${BW}`, 1); tagAt(FR.frames.filter(q => q.type === 'sup' && q.bay === 0), 'E', `END ${BW}`, -1); }
    // CAD-5 (2026-12-13): paper B (D.pB, 0.125 in text), the two notes in lines no wider than the plan (at least 9 in), upwards, the upper raised by the lower's added lines
    { const nh = D.th ? D.th(h * 0.75) : h * 0.75, xW = Math.max(...sup.map((_, k) => Math.max(X(FR.xb(k, 0)), X(FR.xb(k, nb - 1))))) - xMin, wr = t => D.pB ? wrapW(t, nh, Math.max(xW, 9 * D.k)) : [t];
      const n2 = wr(`TOP FLANGES, CONNECTION PLATES, BEARING STIFFENERS${jks.length ? ', JACKING STIFFENERS' : ''} AND INTERMEDIATE STIFFENERS SHOWN TO SCALE. SQUARE = BEARING.` + (flOff ? ' WHERE A TOP FLANGE IS NOT LABELED, ITS SIZE IS ON THE GIRDER ELEVATION.' : '')), up = (n2.length - 1) * 1.3 * nh;
      if (stepped) { const n1 = wr(`INTERMEDIATE ${BW} LINES PARALLEL TO CL OF BEARINGS (TYP.), ONE NORMAL TO THE GIRDERS IN EACH BAY. SPACING MEASURED ALONG CL ROADWAY. W.P. = CL ROADWAY ON CL BEARING.`); n1.forEach((q, i) => D.text(ly.t, xMin, yS + 10 * h + up + (n1.length - 1 - i) * 1.3 * nh, h * 0.75, q)); }
      n2.forEach((q, i) => D.text(ly.t, xMin, yS + 6.4 * h + (n2.length - 1 - i) * 1.3 * nh, h * 0.75, q)); }
    // MDSTY phase 5: the title and its scale under the plan, centered on the support lines (before: the title above the note)
    const xMax = Math.max(...sup.map((_, k) => Math.max(X(FR.xb(k, 0)), X(FR.xb(k, nb - 1)))));
    yEnd = vtitle(D, ly.t, (xMin + xMax) / 2, Math.min(yEnd, D.bbox(i0)[1]), 'FRAMING PLAN');
    // framing data tables (paper D; on paper B the next sheet)
    if (!opt.noTables) { const TB = planTables(G), t1 = table(D, ly.tb, xMin, yEnd - 1.8 * h, TB[0].cols, TB[0].rows, TB[0].title); table(D, ly.tb, xMin, t1.y - h, TB[1].cols, TB[1].rows, TB[1].title); }
    return { id: 'plan', title: 'Framing plan', i0, i1: D.mark(), k: D.k, h: D.h };
  }

  /* ---------- 2: girder elevation (GirderDetail dxfElev) ---------- */
  function elevation(G, D, gi, opt) {
    opt = opt || {}; const g = G.girders[gi] || G.girders[0], v = +opt.vex || 1, S = g.segs, Lg = Math.max(S[S.length - 1].s1, g.bear[g.bear.length - 1]);
    D.k = opt.k || scaleFor(Lg * 12 * 1.1, 30); D.h = (D.txt0 || TXT) * D.k; const h = D.h, i0 = D.mark();
    const ly = { p: D.layer('GRDR-PLAT', 4), w: D.layer('GRDR', 5), st: D.layer('GRDR-STIF', 30), s: D.layer('SPLC', 1), b: D.layer('BRNG', 8), sc: D.layer('STUD', 2), d: D.layer('DIMS', 7), t: D.layer('ANNO-TEXT', 7), tb: D.layer('TABL', 7) };
    const X = x => x * 12, Dw = s => s.D * v, tmax = g.tTmax * v, bmax = g.tBmax * v, yTop = Math.max(...S.map(Dw)), yB = 0;
    /* LDRO (2026-12-02, engineer: "re-lay out flange labels"): where the girder is shallower than 2.5 text heights (paper B, 1:1200), the flange,
       web and stiffener labels are not drawn on and beside the girder at the segment middles (end to end there, over the web and the tag leaders)
       but placed after the dimensions (placeLabels below): the same texts, sizes and justification, each in the first of up to three rows above
       the girder (top flange, web, notes) or two below (bottom flange, web, notes) where its box crosses no line and no text, its middle within its
       segment or a quarter of its width beyond (notes: within 8 h left / 12 h right of where it was), clear of the strips the tag leaders cross. Elsewhere (paper D): as before. */
    // SBELB (2026-12-04): opt.compactH (paper B: 8) the girder depth, in text heights, under which the labels are placed clear (default 2.5)
    const compact = yTop + tmax + bmax < (opt.compactH || 2.5) * h, LB = [];
    /* MDSTY phase 4 (2026-12-10): the web label (paper D, not compact) at the middle of the gap between the stiffener, connection plate and
       bearing lines nearest the middle of its segment that is at least the label's width plus 2 h wide (it was at the segment's middle, on
       the midspan connection plate line); the middle as before where no gap is wide enough */
    const jks = jackMarks(G).map(m => ({ ...m, s: g.bear[m.k] + m.dx }));   // SBJACK2
    const vxs = [...g.cps.map(q => q.s), ...g.stiff, ...g.bear, ...jks.map(m => m.s)].map(X).sort((a, b) => a - b);
    const clearX = (lo, hi, w) => { const m = (lo + hi) / 2, cuts = [lo, ...vxs.filter(x => x > lo && x < hi), hi]; let best = null;
      for (let i = 0; i < cuts.length - 1; i++) { const a = cuts[i], b = cuts[i + 1]; if (b - a < w + 2 * h) continue; const c = (a + b) / 2; if (best == null || Math.abs(c - m) < Math.abs(best - m)) best = c; }
      return best == null ? m : best; };
    const lab = (x, y, hh, t, j, o) => { if (!compact) return D.text(ly.t, x, y, hh, t, j); const w = txW(t, hh); LB.push({ x, y, hh, t, j, c: j === 1 ? x : j === 2 ? x - w / 2 : x + w / 2, w, ...o, lo: o.lo - (o.seg ? 0.25 * w : 0), hi: o.hi + (o.seg ? 0.25 * w : 0) }); };
    S.forEach(s => { D.rect(ly.p, X(s.s0), yB + Dw(s), X(s.s1), yB + Dw(s) + s.topT * v); lab(X((s.s0 + s.s1) / 2), yTop + tmax + 0.6 * h, h * 0.8, rlNm(s) ? `${rlNm(s)} (ROLLED SHAPE)` : `TOP FL. ${frac(s.topB)} x ${frac(s.topT)}`, 1, { side: 1, lo: X(s.s0), hi: X(s.s1), seg: 1 }); });
    /* CADOV (2026-12-11): paper D (not compact), the bottom flange label at the point of its segment nearest the middle clear of the bearing
       triangles (0.7 h either side of the bearing, under the flange) by 0.5 h; the middle as before where none is (paper B places labels clear) */
    const bearX = g.bear.map(X), clearB = (lo, hi, t) => { const m = (lo + hi) / 2; if (compact) return m; const w = txW(t, h * 0.8), ok = c => bearX.every(b => Math.abs(c - b) >= w / 2 + 1.2 * h);
      if (ok(m)) return m; for (let i = 1; i * 0.25 * h <= (hi - lo) / 2; i++) { if (ok(m + i * 0.25 * h)) return m + i * 0.25 * h; if (ok(m - i * 0.25 * h)) return m - i * 0.25 * h; } return m; };
    S.forEach(s => { D.rect(ly.p, X(s.s0), yB - s.botT * v, X(s.s1), yB); const bt = `BOT. FL. ${frac(s.botB)} x ${frac(s.botT)}`; if (!rlNm(s)) lab(clearB(X(s.s0), X(s.s1), bt), yB - bmax - 1.6 * h, h * 0.8, bt, 1, { side: 0, lo: X(s.s0), hi: X(s.s1), seg: 1 }); });
    S.forEach((s, k) => { D.line(ly.w, X(s.s0), yB, X(s.s1), yB); D.line(ly.w, X(s.s0), yB + Dw(s), X(s.s1), yB + Dw(s));
      const dPrev = k ? Dw(S[k - 1]) : 0; D.line(ly.w, X(s.s0), yB, X(s.s0), yB + Math.max(Dw(s), dPrev)); if (k === S.length - 1) D.line(ly.w, X(s.s1), yB, X(s.s1), yB + Dw(s));
      if (!rlNm(s) && (k === 0 || s.tw !== S[k - 1].tw || s.D !== S[k - 1].D)) { const t = `WEB ${frac(s.D)} x ${frac(s.tw)}`; lab(compact ? X((s.s0 + s.s1) / 2) : clearX(X(s.s0), X(s.s1), txW(t, h * 0.8)), yB + Dw(s) * 0.3, h * 0.8, t, 1, { side: 2, lo: X(s.s0), hi: X(s.s1), seg: 1 }); } });
    const Dat = s => Dw(segAt(S, s));
    // stiffeners: connection plates at the cross-frames, bearing stiffeners at the bearings, intermediate stiffeners
    const cps = [...new Set(g.cps.map(q => +q.s.toFixed(4)))];
    cps.forEach(x => D.line(ly.st, X(x), yB, X(x), yB + Dat(x))); if (cps.length) { const t = 'CONN. PL. (TYP.)', w = txW(t, D.th ? D.th(h * 0.7) : h * 0.7) + 0.8 * h, x0 = (!compact && cps.find(c => vxs.every(x => x <= X(c) + 1e-3 || x >= X(c) + w))) || cps[0];   // SBSHT: beside the first plate with room for it before the next line (staggered diaphragms: it ran through the second plate)
      lab(X(x0) + 0.4 * h, yB + Dat(x0) * 0.6, h * 0.7, t, 0, { side: 2, lo: X(x0) - 8 * h, hi: X(x0) + 12 * h }); }
    g.bear.forEach((bx, k) => { const bs = brgType(G, k), sp = +bs.sp || 0, np = Math.max(1, Math.round(+bs.np || 1)), grp = (np - 1) * sp;
      for (let q = 0; q < np; q++) { const x = X(bx) - grp / 2 + q * sp; [-1, 1].forEach(sg => D.line(ly.st, x + sg * (+bs.tp || 0.75) / 2, yB, x + sg * (+bs.tp || 0.75) / 2, yB + Dat(bx))); } });
    jks.forEach(m => { for (let q = 0; q < m.t.np; q++) { const x = X(m.s) + (q - (m.t.np - 1) / 2) * m.t.sp; [-1, 1].forEach(sg => D.line(ly.st, x + sg * m.t.tp / 2, yB, x + sg * m.t.tp / 2, yB + Dat(m.s))); } });
    if (g.stiff.length) { const hid = D.ltype('HIDDEN'); g.stiff.forEach(x => D.line(ly.st, X(x), yB + Dat(x) * 0.06, X(x), yB + Dat(x), hid));
      lab(X(g.stiff[0]) + 0.4 * h, yB + Dat(g.stiff[0]) * 0.4, h * 0.7, opt.typ && opt.typ.stiff ? 'TRANS. STIFF. (TYP.): SEE TABLE' : 'TRANS. STIFF. AS SHOWN (TYP.)', 0, { side: 2, lo: X(g.stiff[0]) - 8 * h, hi: X(g.stiff[0]) + 12 * h }); }
    // stud zones
    const yS = yTop + tmax + 4 * h;
    /* SBELB (2026-12-04): paper B (opt.compactH), where a zone's text is longer than its zone (the texts ran together into a black bar): the zones' ticks
       alone and a note naming the pitch table (opt.studRef, the shear connector sheet) with the steel note under the title (over the zones the splices'
       extension lines ran through it); otherwise (and on paper D) each zone's text over it */
    const zT = z => `${z.nr} STUDS @ ${dIn(z.p)}`, zOne = !!opt.compactH && g.studs.some(z => X_().str(zT(z)).length * 0.9 * 0.75 * h > X(z.s1) - X(z.s0) - 0.4 * h);
    g.studs.forEach(z => { const x1 = X(z.s0), x2 = X(z.s1); D.line(ly.sc, x1, yS, x2, yS); D.line(ly.sc, x1, yS - 0.4 * h, x1, yS + 0.4 * h); D.line(ly.sc, x2, yS - 0.4 * h, x2, yS + 0.4 * h);
      if (!zOne) D.text(ly.t, (x1 + x2) / 2, yS + 0.4 * h, h * 0.75, opt.typ && opt.typ.zones ? `ZONE ${g.studs.indexOf(z) + 1}` : zT(z), 1); });   // SBSET: opt.typ.zones, zone names (the pitches differ among the girders drawn: in the table)
    if (!g.studs.length) D.text(ly.t, 0, yS, h * 0.75, 'STUD PITCH ZONES: NONE ENTERED (FATIGUE & STUDS INPUT TAB).');
    // SBELB (2026-12-04): bc, paper B with the labels placed clear (compactH): the FS mark beside the splice's extension line (centred on it, the line ran through it),
    // the span dimensions' extension lines from under the bottom-flange chain (they ran through its texts at a pier), the web depth written beside its dimension
    const bc = compact && !!opt.compactH;
    g.spl.forEach((s, k) => { D.line(ly.s, X(s), yB - bmax - h, X(s), yB + yTop + tmax + h); D.text(ly.t, X(s) + (bc ? 0.3 * h : 0), yB + yTop + tmax + 6.6 * h, h * 0.8, `FS${k + 1}`, bc ? 0 : 1); });
    g.spl.forEach((s, k) => splElev(D, splR(opt.RS, g, k), X(s), yB, segAt(S, s - 1e-6), segAt(S, s + 1e-6), v, h));
    g.bear.forEach(bx => { const tb = segAt(S, bx).botT * v; D.pline(ly.b, [[X(bx), yB - tb], [X(bx) - h * 0.7, yB - tb - h * 1.2], [X(bx) + h * 0.7, yB - tb - h * 1.2]], true); });
    // dimensions
    const brk = list => [0, ...list].filter((x, k, a) => k === 0 || Math.abs(x - a[k - 1]) > 1e-6);
    const topBrk = S.slice(0, -1).filter((s, k) => s.topB !== S[k + 1].topB || s.topT !== S[k + 1].topT).map(s => X(s.s1)), botBrk = S.slice(0, -1).filter((s, k) => s.botB !== S[k + 1].botB || s.botT !== S[k + 1].botT).map(s => X(s.s1));
    D.chainH(ly.d, brk([...topBrk, X(S[S.length - 1].s1)]), yB + yTop + tmax + 9 * h, yB + yTop + tmax);
    D.chainH(ly.d, [X(g.bear[0]), ...g.spl.map(X), X(g.bear[g.bear.length - 1])], yB + yTop + tmax + 12 * h, yB + yTop);
    D.chainH(ly.d, brk([...botBrk, X(S[S.length - 1].s1)]), yB - bmax - 4.5 * h, yB - bmax);
    G.spans.forEach((_, k) => D.dimH(ly.d, X(g.bear[k]), X(g.bear[k + 1]), yB - bmax - 7.5 * h, yB - bmax - (bc ? 5.9 : 1.4) * h, `SPAN ${k + 1} = <>`));
    if (!bc) D.dimV(ly.d, yB, yB + Dw(S[0]), -4 * h, 0, v === 1 ? 'D = <>' : `D = ${dIn(S[0].D)}`);
    else { D.dimV(ly.d, yB, yB + Dw(S[0]), -4 * h, 0, ' '); D.text(ly.t, -4.6 * h, yB + Dw(S[0]) / 2 - 0.4 * h, h * 0.8, `D = ${dIn(S[0].D)}`, 2); }
    // LDRO (2026-12-02): the tags clear of the texts drawn so far (tag o); between the plate schedule (below) and the title notes (above).
    // Compact (paper B): the tags first, above the girder under the stud zones (2.5 h to 9 h out), FS from the top of the splice line
    const yT = yB + yTop + tmax, yBo = yB - bmax;
    const tS = { S: scene(D, i0), y0: yBo - 11 * h, y1: compact ? yT + 3.6 * h : yT + 13.5 * h, m0: compact ? 2.5 : 4, ...(v > 1 ? { m1: Math.max(9, (yT - yBo) / h + 4) } : {}) }, dy0 = compact ? 1 : -1;   // VEXEL: an exaggerated (deep) girder, the tags may go out past its flanges
    const alongWeb = x => ({ ...tS, ys: [0.4, 0.6, 0.3, 0.7, 0.2, 0.8].map(f => yB + Dat(x) * f) });   // other points of the plate, up its height
    if (cps.length) tag(D, ly.t, X(cps[0]), yB + Dat(cps[0]) * 0.5, 'A', 'CONN. PL.', 1, dy0, alongWeb(cps[0]));
    tag(D, ly.t, X(g.bear[0]), yB + Dat(g.bear[0]) * 0.5, 'B', 'BRG. STIFF.', 1, 1, alongWeb(g.bear[0]));
    if (jks.length) tag(D, ly.t, X(jks[0].s), yB + Dat(jks[0].s) * 0.5, 'J', 'JACKING STIFF. (TYP.)', 1, 1, alongWeb(jks[0].s));   // SBJACK2: SEE THE JACKING SHEET
    g.spl.forEach((sx, k) => tag(D, ly.t, X(sx), compact ? yT : yBo, `${k + 1}`, `FS${k + 1}`, 1, dy0, tS));
    // compact: then the labels, each in the first row (above the girder: 0.6, 1.75, 2.9 h; below: 1.6, 2.75 h; under the span dimensions: 8.7 h,
    // then every 1.15 h; the plate schedule under the lowest label where needed) and the place nearest where it was (middle within its segment or a quarter of its width beyond; notes within 8 h left / 12 h right) where it crosses no line or text, within the girder's length;
    // where there is none, the nearest such place along the girder
    let yLow = Infinity;   // compact: the bottom of the lowest label (the plate schedule goes under it)
    if (compact) { const xL = Math.min(X(S[0].s0), X(g.bear[0])), xR = Math.max(X(Lg), X(g.bear[g.bear.length - 1])), Sc = scene(D, i0), up = [0.6, 1.75, 2.9].map(f => yT + f * h), dn = [1.6, 2.75].map(f => yBo - f * h), far = [...Array(8)].map((_, k) => yBo - (8.7 + 1.15 * k) * h);
      LB.forEach(q => { let pick = null;
        for (const wide of [0, 1]) for (const y of q.side === 1 ? [...up, ...far] : q.side === 0 ? [...dn, ...far] : [...up, ...dn, ...far]) { if (pick) break;   // wide: anywhere along the girder (no place within the segment)
          for (let k = 0; k <= (wide ? 400 : 120) && !pick; k++) for (const sg of k ? [1, -1] : [1]) { const c = q.c + sg * k * 0.5 * h; if (!wide && (c < q.lo || c > q.hi)) continue;
            const B = txBox(q.t, c, y, q.hh, 1); if (B[0] >= xL && B[2] <= xR && clearOf(Sc, [B], [], [], 0.15 * h)) { pick = { c, y, B }; break; } } }
        if (!pick) pick = { c: q.c, y: q.y, B: txBox(q.t, q.c, q.y, q.hh, 1) };
        D.text(ly.t, q.j === 1 ? pick.c : q.j === 2 ? pick.c + q.w / 2 : pick.c - q.w / 2, pick.y, q.hh, q.t, q.j); sceneAdd(Sc, [pick.B], []); yLow = Math.min(yLow, pick.B[1]); }); }
    // SBELB (2026-12-04): opt.noteW (paper B): the steel note in lines no wider than noteW (it was 14.2 in long, wider than paper B's drawing area with the
    // tags left of the girder at every scale), the title raised by the added lines
    const nt = `STEEL: TOP FLANGE ${G.mat.top}, WEB ${G.mat.web}, BOTTOM FLANGE ${G.mat.bot}. CONNECTION PLATES AT ${bwName(G)}S; BEARING STIFFENERS AT BEARINGS${jks.length ? ', JACKING STIFFENERS AT THE JACKS' : ''}. STATIONS FROM CL BRG. ABUT. 1 ALONG THE GIRDER.${opt.typ && opt.typ.note ? ' ' + opt.typ.note : ''}${zOne ? ` SHEAR STUD PITCH ZONES (TICKS OVER THE TOP FLANGE): STUDS PER ROW AND PITCH OF EACH ZONE IN THE STUD PITCH TABLE${opt.studRef ? `, ${opt.studRef}` : ''}.` : ''}`;
    const NL = opt.noteW ? wrapW(nt, h * 0.8, opt.noteW) : [nt], up = (NL.length - 1) * 1.2 * h;
    NL.forEach((q, i) => D.text(ly.t, 0, yB + yTop + tmax + 14.2 * h + up - i * 1.2 * h, h * 0.8, q));
    // MDSTY phase 5: the title and its scale under the elevation, centered on the girder (before: the title above the notes); the plate schedule under them
    const yTi = vtitle(D, ly.t, (Math.min(X(S[0].s0), X(g.bear[0])) + Math.max(X(Lg), X(g.bear[g.bear.length - 1]))) / 2, Math.min(D.bbox(i0)[1], yLow),
      opt.typ && opt.typ.title ? opt.typ.title : `GIRDER ${g.label} ELEVATION (${g.ext ? 'EXTERIOR' : 'INTERIOR'}; PLATES OF ${String((G.P.girders[g.pg] || {}).label || '').toUpperCase() || 'GIRDER ' + (g.pg + 1)})`, v !== 1 ? { vk: D.k / v } : {});   // VEXEL: the exaggeration under the title (was: " - VERTICAL SCALE xv" in it)
    // plate schedule (SBELB, 2026-12-04: its rows in schedOf; opt.noSched: left out, paper B, where the sheets put it on a sheet after the elevation)
    const sc = schedOf(G, g);
    if (!opt.noSched) table(D, ly.tb, 0, Math.min(yB - bmax - 12 * h, yLow - 1.3 * h, yTi - 1.3 * h),   // LDRO: compact, under the lowest label where that is lower; MDSTY phase 5: under the title
      sc.cols, sc.rows, sc.title);
    return { id: 'elev', title: `Girder ${g.label} elevation`, i0, i1: D.mark(), k: D.k, h: D.h, gi: g.i };
  }
  /* wrapW(s, hh, w): s in lines no wider than w at 0.9 hh a character (SharedDxf bbox's estimate, by which the sheets are fitted) (SBELB) */
  function wrapW(s, hh, w) { const W = t => X_().str(t).length * 0.9 * hh; if (W(s) <= w) return [s]; const out = []; let cur = '';
    String(s).split(' ').forEach(wd => { const t = cur ? cur + ' ' + wd : wd; if (cur && W(t) > w) { out.push(cur); cur = wd; } else cur = t; }); if (cur) out.push(cur); return out; }
  /* schedOf(G, g): the plate schedule of girder line g (the elevation's table): { cols, rows, title } (SBELB, 2026-12-04: moved here unchanged from elevation) */
  function schedOf(G, g) {
    const S = g.segs, X = x => x * 12;
    const sched = []; [['TOP FLANGE', s => [s.topB, s.topT], G.mat.top], ['WEB', s => [s.D, s.tw], G.mat.web], ['BOTTOM FLANGE', s => [s.botB, s.botT], G.mat.bot]].forEach(([n, fz, gr]) => {
      let run = null; S.forEach(s => { if (rlNm(s)) { if (run) sched.push(run); run = null; return; }   // ROLL: a rolled segment is one row of the schedule (below), not three plates
        const z = fz(s); if (run && run.z[0] === z[0] && run.z[1] === z[1]) run.s1 = s.s1; else { if (run) sched.push(run); run = { n, z, s0: s.s0, s1: s.s1, gr }; } }); if (run) sched.push(run); });
    { let rr = null; S.forEach(s => { const nm = rlNm(s); if (!nm) { if (rr) sched.push(rr); rr = null; return; } if (rr && rr.nm === nm) rr.s1 = s.s1; else { if (rr) sched.push(rr); rr = { n: 'ROLLED SHAPE', nm, s0: s.s0, s1: s.s1, gr: G.mat.web }; } }); if (rr) sched.push(rr); }   // ROLL (2026-11-23)
    return { cols: ['PLATE', 'FROM', 'TO', 'LENGTH', 'SIZE (IN)', 'GRADE'], rows: sched.map(r => [r.n, dFI(X(r.s0)), dFI(X(r.s1)), dFI(X(r.s1 - r.s0)), r.nm || `${frac(r.z[0])} x ${frac(r.z[1])}`, r.gr]), title: 'PLATE SCHEDULE (STATIONS FROM CL BRG. ABUT. 1, ALONG THE GIRDER)' };
  }

  /* ---------- 3: typical cross-section (GirderDetail dxfSection + dxfApp) ---------- */
  /* SBXS (2026-11-10, engineer: "the cross section graphic dimension lines are overlapping a lot and doesn't look good"): laid out again so
     that no text overlaps another text and no line (extension line, dimension line, leader, outline) crosses a text. Display and DXF only
     (the engineer asked for this drawing to be fixed: its DXF changes; every other drawing is unchanged). The same quantities are dimensioned:
       - left of the deck edge, in four columns 3 text heights apart, inside out: web depth D, girder depth, haunch, deck (slab) thickness
         (were: girder and haunch on the left, web between G1 and G2, deck on the right). A text longer than its dimension (less 0.8 h) is
         written beyond the end of the dimension, its dimension line extended to it: below the girder (web, girder) or above the deck
         (haunch, deck), where no extension line of the other columns reaches;
       - girder spacing and the out-to-out width under the girders (were above the deck, where their extension lines ran through the
         appurtenance callouts): the spacing chain from the deck edges and below the girder labels (the centerline is the extension line),
         the out-to-out under it; the bottom flange dimension under those, its plate size written beside it, past its right extension line,
         where it is wider than the flange (it was centred across both extension lines);
       - the deck-edge chain over the barriers, sidewalks and railings: a text that does not fit its piece goes on a row above the chain
         with a leader to the piece (rows 1.5 h apart, no two texts on a row closer than 0.6 h, no leader through a text);
       - the appurtenance callouts above the chain zone, fanned out: each leader drops to a point of its item clear of the chain's texts and
         extension lines and at least 1.6 h from the other leaders, the rows 1.9 h apart (text 0.7 h), the items nearest the middle lowest.
     h = the text height of the drawing (0.1 in plotted × the scale). Text widths are estimated at 0.68 h per character (Arial-like). */
  const tW = (s, hh) => X_().str(s).length * 0.68 * Math.max(hh, TF.v);   // CAD-4: at the height drawn (the paper D floor)
  const runsOf = v => { const s = [...new Set(v.map(q => +q.toFixed(4)))].sort((a, b) => a - b), out = []; let i = 0;   // as SharedDxf chainH (n@s)
    while (i < s.length - 1) { const d = s[i + 1] - s[i]; let j = i + 1; while (j < s.length - 1 && Math.abs((s[j + 1] - s[j]) - d) < 1e-3) j++; out.push([s[i], s[j], j - i, d]); i = j; } return out; };
  const hitX = (a0, a1, xs) => xs.some(x => Array.isArray(x) ? a1 > x[0] && a0 < x[1] : x > a0 && x < a1);   // xs: x or [x0, x1]
  /* chainFit(D, l, pts, y, dir, o): a horizontal chain through y of the points pts = [[x, yref], …] (n@s runs as chainH), each run's text
     inside its run where it fits (its width + 0.8 h, clear of o.obst, the x or [x0, x1] of lines and texts crossing the text band), else on a row beyond the
     chain (dir +1 above, −1 below) with a leader. o.txt(a, b, n, d): the text of a run (default the measured length or n@s). o.r0 (SBTXT, the
     framing plan: 1.75): the first row above the chain, in text heights (default 1.6, the typical section); o.strict (SBTXT, the framing plan):
     a row's leader must not cross a text written inside a run either. Returns
     { edge (the outermost y used), boxes [[x0, y0, x1, y1]] (texts), lines [x] (extension lines and leaders) } */
  function chainFit(D, l, pts, y, dir, o) {
    o = o || {}; const h = D.h, k = D.k, ref = new Map(pts.map(p => [+p[0].toFixed(4), p[1]])), obst = o.obst || [], boxes = [], lines = [], out = []; let lo = Infinity;   // lo (CAD-5): the lowest of the texts under the line
    runsOf(pts.map(p => p[0])).forEach(([a, b, n, d]) => { const r = !o.txt && n > 1 && D.close ? X_().runText(n, d, D.fmt, { total: b - a, name: o.name ? o.name(a, b, n) : '' }) : null;
      let t = r ? r.t : o.txt ? o.txt(a, b, n, d) : n > 1 ? `${n}@${D.fmt(d)}` : D.fmt(b - a), w = tW(t, h); const mid = (a + b) / 2;
      lines.push(a, b); let fits = w + 0.8 * h <= b - a && !hitX(mid - w / 2 - 0.3 * h, mid + w / 2 + 0.3 * h, obst);
      /* DIM16: the note (0.7 h) under the dimension line where the text is inside its run (dir −1), else after the text; not on the framing
         plan's crowded chains (o.strict): there the text gives n@s = the sum only (engineer decision 2026-12-02, fixlog DIM16, SBAPPR3) */
      if (r && r.note && !o.strict) {
        const wn = tW(r.note, 0.7 * h), yn = y - 1.1 * h;
        if (dir < 0 && fits && wn + 0.8 * h <= b - a && !hitX(mid - wn / 2 - 0.3 * h, mid + wn / 2 + 0.3 * h, obst)) { D.text(l, mid, yn, 0.7 * h, r.note, 1); boxes.push([mid - wn / 2, yn - 0.07 * h, mid + wn / 2, yn + 0.58 * h]); }
        else { t = `${t} ${r.note}`; w = tW(t, h); fits = w + 0.8 * h <= b - a && !hitX(mid - w / 2 - 0.3 * h, mid + w / 2 + 0.3 * h, obst); } }
      let t2 = null; if (!fits && o.xr && / = /.test(t)) { const i = t.indexOf(' = '), a1 = t.slice(0, i), a2 = t.slice(i + 1), w2 = Math.max(tW(a1, h), tW(a2, h));   // CAD-5: paper B framing plan (o.xr), "n@s" over the dimension line and "= total" under it where that fits the run
        if (w2 + 0.8 * h <= b - a && !hitX(mid - w2 / 2 - 0.3 * h, mid + w2 / 2 + 0.3 * h, obst)) { t = a1; w = w2; t2 = a2; fits = true; } }
      D.dim(l, [a, ref.get(+a.toFixed(4))], [b, ref.get(+b.toFixed(4))], [a, y], 0, fits ? t : ' ');
      if (t2) { const yn = y - 1.1 * h; D.text(l, mid, yn, h, t2, 1); boxes.push([mid - w / 2, yn - 0.1 * h, mid + w / 2, yn + 0.82 * h]); lo = Math.min(lo, yn - 0.1 * h); }
      if (fits) boxes.push([mid - w / 2, y + 0.06 * k, mid + w / 2, y + 0.07 * k + 0.82 * h]); else out.push({ t, w, mid }); });
    let edge = dir > 0 ? y + 0.12 * k : Math.min(y - 0.12 * k, lo); const rows = [];
    out.forEach(q => { const L2 = o.xr && / = /.test(q.t) ? [q.t.slice(0, q.t.indexOf(' = ')), q.t.slice(q.t.indexOf(' = ') + 1)] : [q.t], n = L2.length, qw = n > 1 ? Math.max(...L2.map(z => tW(z, h))) : q.w, dn = (n - 1) * 1.5 * h;   // CAD-5: paper B framing plan (o.xr), "n@s = total" on two lines, 1.5 h apart
      for (let r = 0; r < 40; r++) for (const lim of !o.xr ? [null] : r < 3 ? [o.xr] : [o.xr, null]) {   // CAD-5: o.xr [x0, x1]: rows 0 to 2 within it only, then each row within it first, else anywhere as before
      const yb = dir > 0 ? y + (o.r0 || 1.6) * h + 1.5 * h * r : y - 2.4 * h - 1.5 * h * r, ly = yb + (dir > 0 ? -0.15 * h : 0.95 * h);   // text baseline (its box 0.1 h below to 0.82 h above); leader end
      for (const off of [0, 1, -1, 2, -2, 3, -3, 4, -4, 6, -6, 8, -8]) { const c = q.mid + off * 0.5 * qw, B = { x0: c - qw / 2, x1: c + qw / 2, y0: yb - 0.1 * h - (dir > 0 ? 0 : dn), y1: yb + 0.82 * h + (dir > 0 ? dn : 0) };   // CAD-5: two lines take rows r and r + 1
        if ((lim && (B.x0 < lim[0] || B.x1 > lim[1])) || hitX(B.x0 - 0.3 * h, B.x1 + 0.3 * h, obst) || (o.noLdr && boxes.some(b => B.x0 < b[2] + 0.3 * h && B.x1 > b[0] - 0.3 * h && B.y0 < b[3] && B.y1 > b[1])) || rows.some(p => (p.r < r + n && r < p.r + p.n && B.x0 < p.x1 + 0.6 * h && B.x1 > p.x0 - 0.6 * h) || (p.r < r && segBox(q.mid, y, c, ly, p)) || (p.r > r && segBox(p.lx, y, p.c, p.ly, B)))
          || (o.strict && boxes.some(b => segBox(q.mid, y, c, ly, { x0: b[0], y0: b[1], x1: b[2], y1: b[3] })))) continue;   // SBTXT (o.strict, the framing plan): nor a leader through a text inside its run
        rows.push({ r, n, ...B, lx: q.mid, c, ly }); const ldr = !(o.noLdr && off === 0);   // SBFNC (o.noLdr): straight over its own run, no leader
        if (ldr) { D.line(l, q.mid, y, c, ly); arrow(D, l, [q.mid, y], [c, ly]); lines.push(q.mid); } L2.forEach((z, i) => D.text(l, c, dir > 0 ? yb + (n - 1 - i) * 1.5 * h : yb - i * 1.5 * h, h, z, 1)); boxes.push([B.x0, B.y0, B.x1, B.y1]);
        edge = dir > 0 ? Math.max(edge, B.y1) : Math.min(edge, B.y0); return; } } });
    return { edge, boxes, lines };
  }
  // does the segment (x0, y0)-(x1, y1) pass through the box b (x0, x1, y0, y1)?
  function segBox(ax, ay, bx, by, b) {
    const n = 24; for (let i = 0; i <= n; i++) { const t = i / n, x = ax + (bx - ax) * t, y = ay + (by - ay) * t; if (x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1) return true; } return false;
  }
  /* vdim(D, l, p1, p2, x, txt, out): a vertical dimension in the column x; its text inside where it fits (width + 0.8 h), else beyond the
     end out ('lo': below p1, the text ending 0.8 h under yOut; 'hi': above p2, starting 0.8 h over yOut) with the dimension line extended */
  function vdim(D, l, p1, p2, x, txt, out, yOut) {
    const h = D.h, k = D.k, t = X_().str(txt.replace('<>', D.fmt(Math.abs(p2[1] - p1[1])))), w = tW(t, h);
    if (w + 0.8 * h <= Math.abs(p2[1] - p1[1])) { D.dim(l, p1, p2, [x, p1[1]], 90, txt); return; }
    D.dim(l, p1, p2, [x, p1[1]], 90, ' ');
    if (out === 'lo') { const ye = yOut - 0.8 * h; D.line(l, x, p1[1], x, ye - w); D.text(l, x - 0.07 * k, ye, h, t, 2, 90); }
    else { const ye = yOut + 0.8 * h; D.line(l, x, p2[1], x, ye + w); D.text(l, x - 0.07 * k, ye, h, t, 0, 90); }
  }
  /* the general notes of the typical section sheet (GirderDetail dxfSection; the data of this project) */
  function secNotes(G) {
    const dk = G.deck, nb = G.nb, ts = dk.ts, hh = dk.haunch;
    const P = G.P, bo = (P.splices || {}).bolts || {}, sc = P.studs || {};
    const lines = ['DESIGN SPECIFICATION: AASHTO LRFD BRIDGE DESIGN SPECIFICATIONS, 10TH EDITION (2024). LIVE LOAD: HL-93.',
      `STRUCTURAL STEEL: ASTM A709 GRADE ${G.mat.top} TOP FLANGE, ${G.mat.web} WEB, ${G.mat.bot} BOTTOM FLANGE. CHARPY V-NOTCH TESTING PER AASHTO LRFD TABLE 6.6.2.1-2 FOR THE PROJECT TEMPERATURE ZONE.`,
      nb <= 2 ? 'GIRDER TENSION FLANGES AND WEB TENSION ZONES ARE NONREDUNDANT STEEL TENSION MEMBERS (NSTM): FABRICATE UNDER THE FRACTURE CONTROL PLAN OF AASHTO/AWS D1.5 CLAUSE 12.' : `THE BRIDGE HAS ${nb} GIRDERS AND IS LOAD-PATH REDUNDANT; THERE ARE NO NONREDUNDANT STEEL TENSION MEMBERS (NSTM).`,
      `HIGH-STRENGTH BOLTS: ASTM F3125 GRADE ${X_().str(bo.gr || 'A325')}, ${frac(+bo.d || 0.875)} IN. DIAMETER, SLIP-CRITICAL CONNECTIONS WITH CLASS ${X_().str(bo.cls || 'B')} FAYING SURFACES.`,
      `SHEAR CONNECTORS: ${frac(+sc.d || 0.875)} IN. DIAMETER x ${frac(+sc.h || 6)} IN. HEADED STUDS, ASTM A108, AASHTO/AWS D1.5.`,
      `DECK: ${frac(ts)} IN. STRUCTURAL CONCRETE${dk.tdeck > ts + 1e-9 ? ` (${frac(dk.tdeck)} IN. TOTAL)` : ''}, f'c = ${f2(+G.mat.fc || 0)} KSI, HAUNCH ${frac(hh)} IN.${dk.composite ? '' : ' NONCOMPOSITE.'}${dk.tX > 0 ? ` THICKENED OVERHANGS ${frac(dk.tOH)} IN. TOTAL, FROM THE DECK EDGE TO THE EXTERIOR GIRDER TOP FLANGE TIP.` : ''}`,
      'WELDING: AASHTO/AWS D1.5 BRIDGE WELDING CODE.' + (G.girders.some(g => g.segs.length > 1) ? ' FLANGE BUTT SPLICES CJP, GROUND FLUSH AND SMOOTH IN THE DIRECTION OF STRESS.' : ''),
      'ALL DIMENSIONS TO BE VERIFIED AGAINST THE CONTRACT DRAWINGS. GENERATED BY STEEL BRIDGE DESIGN (NEW).'];
    if (G.app && G.app.items.some(a => a.sch)) lines.push('BARRIER, RAILING AND FENCE SHAPES AND HEIGHTS ARE SCHEMATIC.');
    return lines;
  }
  /* SFIL: the typical cross-section in a fill scope (the deck, appurtenances, haunches and girder plates filled in the project's mode) */
  function section(G, D, opt) { return fills.scope(D, () => section0(G, D, opt)); }
  function section0(G, D, opt) {
    opt = opt || {}; const dk = G.deck, nb = G.nb, xg = G.ys.map(y => y * 12), W = xg[nb - 1], xL = -dk.ohL * 12, xR = W + dk.ohR * 12;
    D.k = opt.k || scaleFor((xR - xL) * 1.3, 30); D.h = (D.txt0 || TXT) * D.k; const h = D.h, i0 = D.mark();
    const ly = { g: D.layer('GRDR', 5), dk: D.layer('DECK', 7), d: D.layer('DIMS', 7), t: D.layer('ANNO-TEXT', 7), c: D.layer('CNTR', 8) }, cl = D.ltype('CENTER');
    // DKT (engineer's report 2026-12-02): the deck is drawn and dimensioned at its TOTAL thickness (deck.tdeck: the structural slab t_s plus
    // any thickness above it, e.g. a sacrificial wearing layer), as built; before, at t_s alone. The general notes state both (secNotes).
    const ts = dk.tdeck > dk.ts ? dk.tdeck : dk.ts, hh = dk.haunch, sec = G.girders.map(g => g.segs[0]), tTop = Math.max(...sec.map(s => s.topT)), yT = 0, yDT = yT + hh + ts;
    if (dk.tX > 0) { const tL = xg[0] - sec[0].topB / 2, tR = xg[nb - 1] + sec[nb - 1].topB / 2, yO = yT + hh - dk.tX;   // DKOH: the thickened overhangs, a step at the exterior flange tips
      D.pline(ly.dk, [[xL, yO], [tL, yO], [tL, yT + hh], [tR, yT + hh], [tR, yO], [xR, yO], [xR, yDT], [xL, yDT]], true); }
    else D.rect(ly.dk, xL, yT + hh, xR, yDT);
    const yA = appDraw(G, D, xL, xR, yDT, opt), yDk = yDT + yA;
    let yBot = 0;
    xg.forEach((x, i) => { const s = sec[i], yt = yT - (tTop - s.topT), yb = yt - s.topT - s.D - s.botT; yBot = Math.min(yBot, yb);
      D.rect(ly.g, x - s.topB / 2, yt - s.topT, x + s.topB / 2, yt); D.rect(ly.g, x - s.tw / 2, yt - s.topT - s.D, x + s.tw / 2, yt - s.topT); D.rect(ly.g, x - s.botB / 2, yb, x + s.botB / 2, yt - s.topT - s.D);
      D.line(ly.dk, x - s.topB / 2, yt, x - s.topB / 2, yT + hh); D.line(ly.dk, x + s.topB / 2, yt, x + s.topB / 2, yT + hh);
      if (yT + hh > yt + 1e-9) fills.poly(D, ly.dk, [[x - s.topB / 2, yt], [x + s.topB / 2, yt], [x + s.topB / 2, yT + hh], [x - s.topB / 2, yT + hh]]); });   // SFIL: the haunch (top of the flange to the deck's bottom)
    // girder centerlines and labels; under them the girder spacing (from the deck edges), the out-to-out width and the bottom flange
    xg.forEach((x, i) => { D.line(ly.c, x, yDT + 2 * h, x, yBot - h, cl); D.text(ly.t, x, yBot - 2.3 * h, h, G.girders[i].label, 1); });
    const s0 = sec[0], yt0 = yT - (tTop - s0.topT), yb0 = yt0 - s0.topT - s0.D - s0.botT, fl = opt.plan ? [] : [-s0.botB / 2, s0.botB / 2];
    const x0 = Math.min(xL, -Math.max(s0.topB, s0.botB) / 2), col = j => x0 - (3 + 3 * j) * h, pl = !!opt.plan, cols = pl ? [] : [[col(dk.tX > 0 ? 4 : 3) - 0.2 * D.k, col(0) + 0.05 * D.k]];   /* SBTYP (2026-12-29): opt.plan { ref: the sheet of the typical girder section }, the plan set's section: as wide as the sheet; the girder, web, haunch, deck and flange sizes on the typical girder section */   // DKOH: a fifth column for the overhang   // the left columns (their texts below the girder)
    const yS = yBot - 4.6 * h, C1 = chainFit(D, ly.d, [[xL, yT + hh], ...xg.map(x => [x, yBot - 2.8 * h]), [xR, yT + hh]], yS, -1, { obst: [...fl, xL, xR, ...cols],   // the out-to-out extension lines (xL, xR) and the bottom flange's (fl) pass through its rows
      name: (a, b) => Math.abs(a - xg[0]) < 1e-3 && Math.abs(b - W) < 1e-3 ? 'CL-CL EXT. GIRDERS' : '' });   // DIM16: the note's name of the spacing run from G1 to G_nb (SBDLBL 2026-12-03: plain wording, was 'W_cc', the input's symbol)
    const yO = Math.min(C1.edge, pl ? D.bbox(i0)[1] : Infinity) - 1.9 * h, C2 = chainFit(D, ly.d, [[xL, yT + hh], [xR, yT + hh]], yO, -1, { obst: [...fl, ...cols], txt: () => `${D.fmt(xR - xL)} OUT-TO-OUT OF DECK` });
    const yF = C2.edge - 1.9 * h; if (!pl) { const bt = `BOT. FL. ${dIn(s0.botB)} x ${dIn(s0.botT)}`, bw = tW(bt, h);
    if (bw + 0.8 * h <= s0.botB) D.dimH(ly.d, fl[0], fl[1], yF, yb0, bt);
    else { D.dimH(ly.d, fl[0], fl[1], yF, yb0, ' '); D.line(ly.d, fl[1], yF, fl[1] + 1.2 * h + bw, yF); D.text(ly.t, fl[1] + 1.2 * h, yF + 0.07 * D.k, h, bt); }
    // left of the deck edge: web, girder, haunch and deck in four columns
    vdim(D, ly.d, [-s0.botB / 2, yb0 + s0.botT], [-s0.topB / 2, yt0 - s0.topT], col(0), 'WEB <>', 'lo', yb0);
    vdim(D, ly.d, [-s0.botB / 2, yb0], [-s0.topB / 2, yt0], col(1), 'GIRDER <>', 'lo', yb0);
    if (hh > 0) vdim(D, ly.d, [-s0.topB / 2, yT], [xL, yT + hh], col(2), 'HAUNCH <>', 'hi', yDT);
    if (dk.tX > 0) { vdim(D, ly.d, [-s0.topB / 2, yT + hh], [xL, yDT], col(3), 'DECK <>', 'hi', yDT); vdim(D, ly.d, [xL, yT + hh - dk.tX], [xL, yDT], col(4), 'OVERHANG <>', 'hi', yDT); }   // DKOH: the slab at the flange tip; the overhang at the edge
    else vdim(D, ly.d, [xL, yT + hh], [xL, yDT], col(3), 'DECK <>', 'hi', yDT); }
    if (!pl) { const st = 'SECTION AT CL BRG. ABUT. 1 (FIRST PLATE SEGMENT OF EACH GIRDER); SEE THE PLATE SCHEDULE FOR OTHER PLATES.', SL = D.pB ? wrapW(st, D.th(h * 0.8), Math.max(xR - xL, 6 * D.k)) : [st];   // CAD-5: paper B, in lines no wider than the deck (at least 6 in), upwards
      SL.forEach((q, i) => D.text(ly.t, xL, yDk + 2.3 * h + (SL.length - 1 - i) * 1.3 * (D.th ? D.th(h * 0.8) : h * 0.8), h * 0.8, q)); }
    // MDSTY phase 5: the title and its scale under the section, centered on the deck (before: the title above the note); the general notes under them
    const yTi = vtitle(D, ly.t, (xL + xR) / 2, D.bbox(i0)[1], pl ? 'TYPICAL SECTION' : 'TYPICAL CROSS-SECTION');
    if (pl) wrapW(`SECTION AT CL BRG. ABUT. 1. PLATE SIZES, HAUNCH, DECK AND REINFORCEMENT: SEE THE TYPICAL GIRDER SECTION${opt.plan.ref ? `, ${opt.plan.ref}` : ''}.${dk.tX > 0 ? ` DECK OVERHANGS ${frac(dk.tOH)} IN. TOTAL, FROM THE DECK EDGE TO THE EXTERIOR GIRDER TOP FLANGE TIP.` : ''}`, D.th ? D.th(0.8 * h) : 0.8 * h, Math.max(xR - xL, 14 * D.k)).forEach((q, i) => D.text(ly.t, (xL + xR) / 2, yTi - (1 + 1.4 * i) * h, 0.8 * h, q, 1));
    // general notes (GirderDetail dxfSection; the data of this project). SBTXT: secNotes(G); opt.noNotes (the paper-B sheet: SBDSheets puts them on the next sheet)
    if (!opt.noNotes) notes(D, ly.t, xL, Math.min(yF - 4.5 * h, yTi - 2 * h), 'GENERAL NOTES', secNotes(G), 90);
    return { id: 'sec', title: 'Typical cross-section', i0, i1: D.mark(), k: D.k, h: D.h };
  }
  /* appurtenances on the section (GirderDetail dxfApp); returns the height used above the deck top. SBXS: the deck-edge chain with chainFit;
     the callouts fanned out above it (see section) */
  function appDraw(G, D, xL, xR, yTop, opt) {
    const A = G.app ? G.app.items : []; if (!A.length) return 0;
    const h = D.h, X = x => xL + x * 12, ly = { b: D.layer('DECK-BARR', 8), c: D.layer('DECK-CURB', 8), r: D.layer('DECK-RAIL', 1), s: D.layer('DECK-SDWK', 9), m: D.layer('DECK-MEDN', 9), w: D.layer('DECK-WSRF', 3), t: D.layer('ANNO-TEXT', 7), d: D.layer('DIMS', 7) };
    const kl = L => L ? ` (${f3(L.plf)} KLF ${L.cat}${L.ovr ? ', OVERRIDE' : ''})` : '', labs = []; let top = 0, ovY = 0;
    // labs: { s, y (anchor height), a0, a1 (the anchor may be anywhere from a0 to a1 on the item's top), pt (a railing: the anchor at its post) }
    A.forEach(a => { const y0 = yTop + a.y0;
      if (a.k === 'sw' || a.k === 'med' || a.k === 'curb') { D.rect(a.k === 'sw' ? ly.s : a.k === 'med' ? ly.m : ly.c, X(a.x0), y0, X(a.x1), y0 + a.h);
        if (a.k === 'med' && a.joint) D.line(ly.m, X((a.x0 + a.x1) / 2), y0 + a.h + h, X((a.x0 + a.x1) / 2), yTop - 1.5 * h, D.ltype('HIDDEN'));
        labs.push({ a0: X(a.x0), a1: X(a.x1), y: y0 + a.h, s: a.k === 'sw' ? `${a.sd === 'L' ? 'LEFT' : 'RIGHT'} SIDEWALK ${dFI((a.x1 - a.x0) * 12)} x ${dIn(a.h)}${kl(a.L)}` : a.k === 'med' ? `RAISED MEDIAN ${dFI((a.x1 - a.x0) * 12)} x ${dIn(a.h)}${kl(a.L)}${a.joint ? ', LONGIT. JOINT' : ''}` : `CURB ${dIn((a.x1 - a.x0) * 12)} x ${dIn(a.h)}${kl(a.L)}` }); }
      else if (a.k === 'bar') { const w = (a.x1 - a.x0) * 12, s = a.sd === 'L' ? 1 : -1, x0 = a.sd === 'L' ? X(a.x0) : X(a.x1);
        D.pline(ly.b, barOutline(a).map(([u, y]) => [x0 + s * u, y0 + y]), true);   // FOB: the outline of barOutline (entered: BAR_SCH, the same points as before)
        if (a.geo) { const ut = Math.max(...a.pts.filter(p => p[1] >= a.h - 1e-9).map(p => p[0])), u0 = Math.min(...a.pts.filter(p => p[1] >= a.h - 1e-9).map(p => p[0]));   // GEOM: the label on the top of the outline
          labs.push({ a0: Math.min(x0 + s * u0, x0 + s * ut), a1: Math.max(x0 + s * u0, x0 + s * ut), y: y0 + a.h, bar: { x0, s, w, y0, o: barOutline(a) }, s: `BARRIER ${dFI(w)} AT DECK x ${dIn(a.h)} HIGH, FROM ITS GEOMETRY${kl(a.L)}` }); }
        else labs.push({ a0: Math.min(x0, x0 + s * 0.42 * w), a1: Math.max(x0, x0 + s * 0.42 * w), y: y0 + a.h, bar: { x0, s, w, y0, o: barOutline(a) }, s: `BARRIER ${dFI(w)} AT DECK${kl(a.L)}, SHAPE AND HEIGHT SCHEMATIC` }); }
      else if (a.k === 'rail' || a.k === 'fence') { const x = X(a.x); fenceParts(a).forEach(q => q.r ? D.rect(ly.r, x + q.r[0], y0 + q.r[1], x + q.r[2], y0 + q.r[3]) : D.pline(ly.r, q.p.map(([u, y]) => [x + u, y0 + y]), false));   // FENCE (2026-12-14): post, plate, rails (and the fence's mesh), see fenceParts
        labs.push({ a0: x, a1: x, pt: true, y: y0 + a.h, s: `${a.k === 'rail' ? 'RAILING' : 'SIDEWALK RAILING OR FENCE'} AT ${dFI((a.sd === 'L' ? a.x : G.app.Wd - a.x) * 12)} FROM DECK EDGE${kl(a.L)}, SHAPE AND HEIGHT SCHEMATIC` }); }
      else { const t = a.h > 0 ? a.h : 0, yb = yTop + ovY, x0 = X(a.x0), x1 = X(a.x1), q = a.L && a.L.q != null ? a.L.q : a.L ? a.L.plf * 1000 / (a.x1 - a.x0) : 0;
        if (t > 0) { D.rect(ly.w, x0, yb, x1, yb + t); ovY += t; } else { D.line(ly.w, x0, yb + 0.5, x1, yb + 0.5, D.ltype('HIDDEN')); ovY += 0.5; }
        labs.push({ a0: x0, a1: x1, y: yb + Math.max(t, 0.5), ws: true, s: `${a.k === 'ws' ? 'FUTURE WEARING SURFACE' : X_().str(a.L.desc).toUpperCase()} ${t > 0 ? `${dIn(t)} x ${f0(a.L.gam * 1000)} PCF = ` : ''}${Math.abs(q - Math.round(q)) < 0.05 ? f0(q) : q.toFixed(1)} PSF${kl(a.L)}${t > 0 ? '' : ', THICKNESS NOT SET (LINE ONLY)'}` }); }
      top = Math.max(top, a.y0 + (a.h || 0)); });
    // the deck-edge chain: deck edges, item edges, railings
    const xs = [xL, xR]; A.forEach(a => { if (a.x0 != null && a.k !== 'ws' && a.k !== 'ovl') xs.push(X(a.x0), X(a.x1)); else if (a.x != null) xs.push(X(a.x)); });
    /* SBFNC (2026-12-03, engineer: a fence on the barrier made the section "very messy"): each extension line of the chain starts at the top of
       what stands at its x (barrier outline, sidewalk / curb / median top, railing / fence top, also within the fence's 6 in rail marks; else the deck top), so none runs through a
       barrier or along a fence (they all started at the deck top); a run's text that does not fit its run goes on the row above without a
       leader where it can sit straight over its run (o.noLdr; else with a leader as before). The chain's points, values and texts are the same. */
    const topX = x => { let t = yTop; A.forEach(a => { const y0 = yTop + a.y0;
      if (a.k === 'sw' || a.k === 'med' || a.k === 'curb') { if (x >= X(a.x0) - 1e-6 && x <= X(a.x1) + 1e-6) t = Math.max(t, y0 + a.h); }
      else if (a.k === 'bar') { const w = (a.x1 - a.x0) * 12, sg = a.sd === 'L' ? 1 : -1, b0 = a.sd === 'L' ? X(a.x0) : X(a.x1), u = sg * (x - b0); if (u >= -1e-6 && u <= w + 1e-6) { const y = topOf(barOutline(a), Math.min(w, Math.max(0, u))); if (y != null) t = Math.max(t, y0 + y); } }
      else if ((a.k === 'rail' || a.k === 'fence') && Math.abs(x - X(a.x)) <= 3 + 1e-6) t = Math.max(t, y0 + a.h); }); return t; };   // within its 6 in rail marks
    const yC = yTop + top + 1.5 * h, C = chainFit(D, ly.d, xs.map(x => [x, topX(x)]), yC, 1, { noLdr: true });
    // the callouts. Leaders: each clear of the chain's texts (0.3 h), its extension lines and leaders (0.6 h), the deck edges and the other
    // callouts' leaders (1.6 h apart); on the item's top where it can be (nearest its middle), else the nearest free point, reached by a
    // sloped leg under the chain; the wearing surface and overlays (any point along the deck, not through a barrier, sidewalk, curb or
    // median) last. Texts: rows 1.9 h apart above the chain zone (text 0.7 h); the callouts nearest the middle of the deck lowest, each on
    // the lowest row where its text clears the texts on that row and the leaders passing through it, and its leader clears the texts
    // below; texts towards the middle (left of the middle: written to the right of the leader). Where that cannot be done, every text to
    // the right of its leader, the leftmost highest (always possible).
    /* CAD-5 (2026-12-13): opt.keyed (paper B, where the section with its callouts does not fit the sheet): each callout a number "(n)", in
       order of x, its text pushed to opt.keyedOut (the sheets put them on the section's second sheet as keyed notes) */
    if (opt && opt.keyed) labs.slice().sort((p, q) => (p.a0 + p.a1) - (q.a0 + q.a1)).forEach((q, i) => { if (opt.keyedOut) opt.keyedOut.push(q.s); q.s = `(${i + 1})`; });
    const pl = !!(opt && opt.plan), wB = t => X_().str(t).length * 0.9 * (D.th ? D.th(th) : th);   // CAD-5: paper B, widths as the sheet's extents measure them (0.9 x height a character)
    const wrapCo = (t, f) => { if (!D.pB && !(pl && f)) return [t]; const ww = Math.max((f || 0.4) * (xR - xL), 2.5 * D.k), out = []; let cur = ''; (pl ? X_().str(t).match(/\([^)]*\)\S*|\S+/g) || [] : X_().str(t).split(' ')).forEach(w => { if (cur && wB(cur + ' ' + w) > ww) { out.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w; }); if (cur) out.push(cur); return out; };
    const th = h * 0.7, mid = (xL + xR) / 2, yK = yC - 0.6 * h, yR = C.edge + 1.6 * h, gap = (D.pB ? 1.6 : 1.9) * h;   // CAD-5: paper B, rows 1.6 h apart (0.125 in text)
    const clr = x => !C.boxes.some(b => x > b[0] - 0.3 * h && x < b[2] + 0.3 * h) && !C.lines.some(v => Math.abs(x - v) < 0.6 * h) && x > xL + 0.6 * h && x < xR - 0.6 * h;
    const own = A.filter(a => a.k !== 'ws' && a.k !== 'ovl' && a.x0 != null).map(a => [X(a.x0), X(a.x1)]), taken = [];
    // SBFNC: a railing or fence standing on a barrier is placed after the barriers' callouts (so the barrier's leader takes the place beside
    // the fence and the fence's leader goes from its top end; before, in order of x, the fence's took that place and the barrier's crossed it)
    const onBar = q => q.pt && labs.some(b => b.bar && q.a0 >= Math.min(b.bar.x0, b.bar.x0 + b.bar.s * b.bar.w) - 1e-6 && q.a0 <= Math.max(b.bar.x0, b.bar.x0 + b.bar.s * b.bar.w) + 1e-6);
    [...labs.filter(q => !q.ws && !onBar(q)).sort((p, q) => (p.a0 + p.a1) - (q.a0 + q.a1)), ...labs.filter(q => !q.ws && onBar(q)), ...labs.filter(q => q.ws)].forEach(q => {
      const c = (q.a0 + q.a1) / 2, st = 0.25 * h, cand = [], ok = x => clr(x) && taken.every(t => Math.abs(t - x) >= 1.6 * h) && (!q.ws || !own.some(([u, v]) => x > u - 0.3 * h && x < v + 0.3 * h));
      for (let x = q.a0 + (q.pt ? 0 : 0.4 * h); x <= q.a1 - (q.pt ? 0 : 0.4 * h) + 1e-9; x += st) cand.push(x);
      cand.sort((u, v) => Math.abs(u - c) - Math.abs(v - c)); for (let d = st; d <= xR - xL; d += st) cand.push(q.a0 - d, q.a1 + d);
      q.xf = cand.find(ok); if (q.xf == null) q.xf = c; taken.push(q.xf); q.ax = Math.min(q.a1, Math.max(q.a0, q.xf)); q.L = wrapCo(q.s); q.w = Math.max(...q.L.map(t => D.pB ? wB(t) : tW(t, th)));
      // SBFNC: a barrier callout whose tip would land on a railing or fence standing on the barrier (within its 6 in rail marks + 0.5 h), or
      // whose sloped leg would cross one (the fence between the tip and the leader), points at the barrier's top surface 0.5 h past the
      // fence's rail marks on the side of its leader instead (it pointed at the fence's foot, its leader along or across the fence)
      if (q.bar) { const fx = A.filter(a => (a.k === 'rail' || a.k === 'fence')).map(a => X(a.x)).find(x => x > Math.min(q.ax, q.xf) - 3 - 0.5 * h && x < Math.max(q.ax, q.xf) + 3 + 0.5 * h);
        if (fx != null) { const b = q.bar, lo = Math.min(b.x0, b.x0 + b.s * b.w), hi = Math.max(b.x0, b.x0 + b.s * b.w), sd = q.xf >= fx ? 1 : -1;
          const topU = x => x >= lo && x <= hi ? topOf(b.o, Math.min(b.w, Math.max(0, b.s * (x - b.x0)))) : null, x1 = fx + sd * (3 + 0.5 * h), x2 = fx - sd * (3 + 0.5 * h);
          if (topU(x1) != null) { q.ax = x1; q.ty = b.y0 + topU(x1); }
          // no room on the barrier on the leader's side (the fence at the barrier's inner toe): the tip on the other side of the fence, the
          // leader straight up from it to 0.5 h under the chain's arrows' row (yK − 0.5 h, above the fence's top), across, then up (q.dog)
          else if (topU(x2) != null) { q.ax = x2; q.ty = b.y0 + topU(x2); q.dog = true; } } } });
    /* CAD-5 (2026-12-13): paper B (D.pB, 0.125 in text), each callout in lines no wider than 40 % of the deck (at least 2.5 in), a callout
       taking as many rows as it has lines (its leader to its lowest); paper D one line each as before (the same tests then) */
    const place = (list, leftOf) => { const put = [];
      for (const q of list) { const left = leftOf(q), x0 = left ? q.xf + 0.8 * th : q.xf - 0.8 * th - q.w, n = q.L.length, o = { xf: q.xf, left, x0, x1: x0 + q.w, n }; let r = 0;
        for (; r < 60; r++) if (put.every(p => (p.r < r + n && r < p.r + p.n) ? (o.x1 + 0.6 * h < p.x0 || o.x0 - 0.6 * h > p.x1)
          : (p.r < r ? !(o.xf > p.x0 - 0.3 * h && o.xf < p.x1 + 0.3 * h) : true) && (r < p.r ? !(p.xf > o.x0 - 0.3 * h && p.xf < o.x1 + 0.3 * h) : true))) break;
        if (r === 60) return null; put.push({ q, ...o, r }); }
      return put; };
    /* SBTYP (2026-12-29): the plan set's section (opt.plan): every callout within the deck's width (m: that much past its edges), so that the deck fills the sheet. Every choice of
       sides (text right or left of its leader) is tried: a callout whose text another's leader passes through goes above that one, those that
       overlap on different rows; kept: the fewest rows, then the most texts written towards the middle. null: none fits. Paper B: as far past the deck as the sheet allows;
       paper D: only where they do not fit within the deck */
    const placeP = m0 => { const n = labs.length; if (n > 10) return null; let best = null;
      const O = labs.map(q => [true, false].map(l => { const x0 = l ? q.xf + 0.8 * th : q.xf - 0.8 * th - q.w; return x0 >= xL - m0 - 1e-6 && x0 + q.w <= xR + m0 + 1e-6 ? { q, xf: q.xf, left: l, x0, x1: x0 + q.w, n: q.L.length, r: -1, in: l === (q.xf <= mid) } : null; }));
      const thru = (i, j) => i !== j && i.xf > j.x0 - 0.3 * h && i.xf < j.x1 + 0.3 * h, meet = (i, j) => i.x1 + 0.6 * h >= j.x0 && i.x0 - 0.6 * h <= j.x1;   // i's leader through j's text; the texts side by side with less than 0.6 h
      for (let m = 0; m < 1 << n; m++) { const T = O.map((o, i) => o[(m >> i) & 1]); if (T.some(o => !o)) continue; T.sort((u, v) => Math.abs(u.xf - mid) - Math.abs(v.xf - mid)); T.forEach(o => { o.r = -1; }); const put = [];
        while (put.length < n) { const o = T.find(j => j.r < 0 && T.every(i => i.r >= 0 || !thru(i, j))); if (!o) break; let r = Math.max(0, ...put.filter(i => thru(i, o)).map(i => i.r + i.n));
          for (let c; (c = put.find(p => p.r < r + o.n && r < p.r + p.n && meet(o, p))); ) r = c.r + c.n; o.r = r; put.push(o); }
        if (put.length < n) continue; const nr = Math.max(...put.map(p => p.r + p.n)), c = nr * 100 - put.filter(p => p.in).length; if (!best || c < best.c) best = { c, put: put.map(p => ({ ...p })) }; }
      return best && best.put; };
    const place2 = () => place(labs.slice().sort((p, q) => Math.abs(p.xf - mid) - Math.abs(q.xf - mid)), q => q.xf <= mid ? q.xf + 0.8 * th + q.w <= xR || q.xf - 0.8 * th - q.w < xL : q.xf - 0.8 * th - q.w < xL && q.xf + 0.8 * th + q.w <= xR)
      || place(labs.slice().sort((p, q) => q.xf - p.xf), () => true);
    /* CAD-5: paper B, the callouts wrapped at 90, 75, 60, 50, else 40 % of the deck width: the fewest rows among those whose callouts and
       deck together are no wider than 11.5 in (the drawing area's 14.75 in less the dimensions left of the deck), else 40 % */
    let inP = null; if (pl) { const mS = Math.max(0, ((D.pB ? 15.2 : 32.2) * D.k - (xR - xL)) / 2); for (const m0 of D.pB ? [mS] : [0, mS]) if (!inP) for (const f of [1, 0.75, 0.6, 0.5, 0.4, 0.3]) { labs.forEach(q => { q.L = wrapCo(q.s, f); q.w = Math.max(...q.L.map(wB)); }); const pt = placeP(m0); if (!pt) continue;   // SBTYP: in lines of 100 to 30 % of the deck (at least 2.5 in): the fewest rows
        const nr = Math.max(0, ...pt.map(p => p.r + p.n)); if (!inP || nr < inP.nr) inP = { nr, pt, L: labs.map(q => [q.L, q.w]) }; }
      if (inP) labs.forEach((q, i) => { [q.L, q.w] = inP.L[i]; }); else labs.forEach(q => { q.L = wrapCo(q.s); q.w = Math.max(...q.L.map(t => D.pB ? wB(t) : tW(t, th))); }); }
    if (D.pB && !inP) { let best = null; for (const f of [0.9, 0.75, 0.6, 0.5, 0.4]) { labs.forEach(q => { q.L = wrapCo(q.s, f); q.w = Math.max(...q.L.map(wB)); }); const pt = place2(); if (!pt) continue;
        const W = Math.max(xR, ...pt.map(p => p.x1)) - Math.min(xL, ...pt.map(p => p.x0)), nr = Math.max(0, ...pt.map(p => p.r + p.n));
        if (W <= (pl ? 15.4 : 11.5) * D.k && (!best || nr < best.nr)) best = { f, nr }; }
      const f = best ? best.f : 0.4; labs.forEach(q => { q.L = wrapCo(q.s, f); q.w = Math.max(...q.L.map(wB)); }); }
    const put = inP ? inP.pt : place2();
    put.forEach(p => { const q = p.q, yl = yR + p.r * gap;
      if (Math.abs(q.ax - q.xf) < 1e-6) { D.line(ly.t, q.xf, q.y, q.xf, yl + 0.4 * th); arrow(D, ly.t, [q.xf, q.y], [q.xf, yl + 0.4 * th]); }
      else if (q.dog) { const yd = yK - 0.5 * h; D.line(ly.t, q.ax, q.ty, q.ax, yd); arrow(D, ly.t, [q.ax, q.ty], [q.ax, yd]); D.line(ly.t, q.ax, yd, q.xf, yd); D.line(ly.t, q.xf, yd, q.xf, yl + 0.4 * th); }   // SBFNC
      else { const ty = q.ty == null ? q.y : q.ty; D.line(ly.t, q.ax, ty, q.xf, yK); arrow(D, ly.t, [q.ax, ty], [q.xf, yK]); D.line(ly.t, q.xf, yK, q.xf, yl + 0.4 * th); }   // LDRA: the arrowhead on the item (SBFNC: q.ty)
      if (pl && q.L.length > 1) D.line(ly.t, q.xf, yl + 0.4 * th, q.xf, yl + (q.L.length - 1) * gap + 0.4 * th);   // SBTYP: the leader along its callout's lines, to the first
      { const ys = yl + (pl ? q.L.length - 1 : 0) * gap + 0.4 * th; D.line(ly.t, q.xf, ys, q.xf + (p.left ? 0.6 : -0.6) * th, ys); } q.L.forEach((t, i) => D.text(ly.t, p.left ? p.x0 : p.x1, yl + (q.L.length - 1 - i) * gap, th, t, p.left ? 0 : 2)); });
    const nr = put.length ? Math.max(...put.map(q => q.r + q.n)) : 0;
    return (yR - yTop) + nr * gap + h;
  }

  /* all(G, opt): the three drawings in one model space (plan at the origin, the elevation of girder opt.gi below it, the section below
     that), each at its own scale. Returns { D (SharedDxf drawing), views: [{ id, title, i0, i1, k, h }] }. */
  function all(G, opt) {
    opt = opt || {}; const D = X_().drawing({ prefix: opt.prefix == null ? 'S-' : opt.prefix, fmt: X_().fmtFtIn16, close: true, dimArrows: true }), views = [];   // DIM16; LDRA: arrowheads on the dimensions
    fills.attach(D, opt.fill || fills.modeOf(G.P));   // SFIL: the section fills of the project's setting (opt.fill: a mode in its place)
    const place = v => { if (views.length) { const p = views[views.length - 1], bp = D.bbox(p.i0, p.i1), b = D.bbox(v.i0, v.i1); if (isFinite(b[0])) D.move(v.i0, bp[0] - b[0], bp[1] - 4 * p.h - b[3]); } views.push(v); };
    place(plan(G, D, opt)); place(elevation(G, D, opt.gi || 0, opt)); place(section(G, D, opt));
    return { D, views };
  }
  /* dxf(G, opt): the DXF text of all() */
  function dxf(G, opt) { const A = all(G, opt); return A.D.toDXF({ ltscale: 1 }); }

  window.SBDDrawings = { fit: { scene, clearOf, sceneAdd, txBox, txW, chainFit }, jackMarks, schedOf, vexFor, SCALES, SCALE_NAME, TXT, scaleFor, plateGirderOf, appOf, BAR_SCH, barOutline, fenceParts, barPts, topOf, topAt, model, plan, planTables, secNotes, elevation, section, all, dxf, table, notes, vtitle, TH, TF, bubble, cutMark, tag, arrow, segAt, splR, brgType, tsType, bwName, fills };
})();
