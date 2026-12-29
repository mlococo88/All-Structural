/* apps/steel-bridge/engine/sheets.js — the drawing set: every sheet GirderDetail exports, each with its border and title block
   (window.SBDSheets). Classic script, no DOM. Display and export only: nothing here feeds a result.
   Needs (loaded first, read at call time): shared/dxf.js, engine/drawings.js (SBDDrawings: geometry, plan, elevation, section, table,
   notes, tag), engine/framing.js, engine/flexure.js (envelopeStrI, factors), engine/crossframes.js, engine/constructibility.js (OH_DEF),
   engine/fatigue.js (DET), engine/welds.js (wMinFor), engine/analysis.js (allowOf); for results(): report/data.js (SBDReportData),
   report/builders.js (SBDReportBuild) and ui/welds.js (SBDWeldsUI.build), as the Report tab.

   Ported 2026-10-30 from GirderDetail ("Steel Bridge Design.html", the R12 sheet set of its DXF export), item SB2-DW5:
     sheets and title block      dxfSheet, dxfBuild (anchors `function dxfSheet(D, S, drawFn, ctx, ox) {`, `function dxfBuild(lay) {`):
                                 paper D 34 x 22 in (or B 17 x 11), drawing area 31.75 x 17.45 in (B 14.75 x 7.75 in, SBTB), the smallest plot scale of the list
                                 (not below the sheet's minimum) at which the sheet fits; border, inner border, title block cells
                                 PROJECT, PROJECT NO., SHEET TITLE, SCALE, DESIGNED / CHECKED, SHEET n OF N, footer;
     cover and sheet index       dxfCover;   erection diagram, shipping pieces, work points   dxfErect;
     elevation with the Strength I moment envelope, plate schedule, camber tables and diagram   dxfElev (one and all girders);
     typical section, general notes, weld symbols, quantities   dxfSection;   field splice   dxfSplice;
     analysis diagrams   dxfPlot, dxfLab, dxfDiag;   design summary   dxfSummary;   bearing reactions   dxfReac;
     fatigue and fracture   dxfFat;   deck overhang   dxfOH;   bearing stiffeners   dxfBS;   cross-frame or diaphragm   dxfCF;
     transverse stiffeners and connection plates   dxfTS;   shear connectors   dxfSC;   standard details and staging notes   dxfStd;
     flange transitions   dxfWT;   weld symbol   dxfWeld.
   Differences (decisions recorded in fixlog/steel-bridge.md, SB2-DW6 to DW12):
     - the sheets are drawn in model space, each with its border and title block at its plot scale (GirderDetail's R12 format); its
       "layouts" format (paper-space layouts with viewports) was written by ezdxf running in the browser (Pyodide), which this app does
       not load, and DXF R12 has a single paper space (SB2-DW6);
     - every girder line gets its own elevation and camber (the plates of the plate girder that loads it, SB2-DW1); results per plate
       girder (one analysis per plate girder, mapped to each girder's own stations as the drawings do, SB2-DW2);
     - analysis diagrams: moments, shears, dead-load deflections; the flange-stress plots are left out (the app works the flange stresses
       at its check locations, not along the girder) (SB2-DW8);
     - bearing reactions: DC1, DC2, DW, LL+IM and their service sums; the jacking and seismic columns are left out (not worked in this
       app) (SB2-DW9);
     - quantities: from the plates, stiffeners, splices and studs of this project (GirderDetail: Design all's cost list) (SB2-DW10).

   Units: drawings full size in inches; stations ft; forces kip, kip-ft; deflections in. */
(function () {
  'use strict';
  const X_ = () => window.SharedDxf, DW = () => window.SBDDrawings;
  const f0 = v => (+v).toFixed(0), f1 = v => (+v).toFixed(1), f2 = v => (+v).toFixed(2);
  const fPct = v => (+v).toFixed(1).replace(/\.0$/, '');   // SBSIMP (2026-12-02, display only): a percentage to 0.1, "2.5", "3" (the detail allowance)
  const frac = v => X_().frac(v), dIn = v => `${X_().frac(v)}"`, dFI = v => X_().fmtFtIn16(v), str = s => X_().str(s);   // DIM16 (2026-11-30): feet-inches to 1/16 in
  const PAPER = { D: [34, 22], B: [17, 11] };
  /* SBTB (2026-12-04, engineer: on 11 x 17 "the title block is very big"): the title block's height (in) and the drawing area's height
     (in, plotted) of a paper: D 2.6 in and 22 - 4.55 = 17.45 in as before; B 1.3 in (was 2.6 in, paper D's) and 11 - 3.25 = 7.75 in (was
     6.45 in): the area's top 1.0 in below the paper edge and its bottom 0.45 in above the title block, as on D */
  const TBH = p => p === 'B' ? 1.3 : 2.6, AREA_H = p => (PAPER[p] || PAPER.D)[1] - (p === 'B' ? 3.25 : 4.55);
  const GAM = 490 / 1728;   // steel, lb/in^3 (490 pcf; the analysis's 3.4028 lb/ft per in^2, SB2-A2)
  const nm = v => (v === '' || v == null ? NaN : +v);
  const ED = 'AASHTO LRFD 10TH ED.';
  const supName = (k, n) => k === 0 ? 'ABUT. 1' : k === n - 1 ? 'ABUT. 2' : `PIER ${k}`;
  /* SBELB (2026-12-04, engineer: "when using 11x17 sheets, some of the details don't look right"): paper B only. A text written in lines no
     wider than w (drawing units; w = Infinity: one D.text call, as before), each line dy (default 1.4 hh) below the last (width estimated at
     0.9 hh a character, as SharedDxf bbox, by which a sheet is fitted); returns the number of lines */
  const tWs = (s, hh) => str(s).length * 0.9 * Math.max(hh, DW().TF.v);   // as SharedDxf bbox (the width the sheets fit)
  function wrapLines(s, hh, w) { if (!(w < Infinity) || tWs(s, hh) <= w) return [s]; const out = []; let cur = '';
    String(s).split(' ').forEach(wd => { const t = cur ? cur + ' ' + wd : wd; if (cur && tWs(t, hh) > w) { out.push(cur); cur = wd; } else cur = t; }); if (cur) out.push(cur); return out; }
  function wtext(D, l, x, y, hh, s, w, dy) { hh = DW().TH(D, hh); const L = wrapLines(s, hh, w); L.forEach((t, i) => D.text(l, x, y - i * (dy || 1.4 * hh), hh, t)); return L.length; }
  const isB = C => !!(C && C.o && C.o.paper === 'B');
  /* TeX of a check title as plain text (SharedSteps.toText; $ removed) */
  const plain = s => { const S = window.SharedSteps, t = S && S.toText ? String(s || '').replace(/\$([^$]*)\$/g, (m, q) => S.toText(q, { legacy: true })) : String(s || ''); return t.replace(/\$/g, ''); };
  /* fitT(s, n) (SBSHT): a table cell's text without subscript marks (f_(bu) -> fbu), at most n characters: without its formula, else cut before a parenthesis, else after a whole word */
  const fitT = (s, n) => { let t = plain(s).replace(/<[^>]*>/g, '').replace(/\{\}/g, '').replace(/_\(([^()]*)\)/g, '$1').replace(/_\{([^{}]*)\}/g, '$1').replace(/_/g, ''); if (t.length > n) t = t.replace(/, [^,]*[≤≥][^,]*$/, ''); if (t.length <= n) return str(t);
    const c = t.slice(0, n), o = c.lastIndexOf(' ('); return str(o > 15 ? c.slice(0, o) : c.slice(0, Math.max(c.lastIndexOf(' '), 1)) + ' ...'); };   // str last: it writes each Greek letter as \U+XXXX, which must not be counted or cut

  /* ---------- results the sheets read (the same functions as the tabs) ---------- */
  /* results(P, G): per plate girder used by a girder line (G.girders[i].pg): { B (report/data.js compute: an, spl, fat, cn, shear, flex,
     rating), an, spl, fat, gov (report/builders.js summary rows), wt (ui/welds.js build), err }. The analysis of each plate girder runs
     once (analyzeGirder memoised for this call, as report/data.js does). */
  function results(P, G) {
    const AN = window.SBDAnalysis, out = { pg: {}, pgs: [] };
    const pgs = [...new Set(G.girders.map(g => g.pg))]; out.pgs = pgs;
    const orig = AN && AN.analyzeGirder, memo = new Map();
    if (AN) AN.analyzeGirder = (P_, gi, o) => { if (P_ !== P) return orig(P_, gi, o); const k = gi + '|' + JSON.stringify(o || {}); if (!memo.has(k)) memo.set(k, orig(P_, gi, o)); return memo.get(k); };
    try {
      pgs.forEach(pg => { const r = { pg, err: {} };
        try { const MD = window.SBDModel, Pv = MD && MD.atLine && P.girders[pg] ? MD.atLine(P, pg, MD.designLine(P, P.girders[pg])) : P;   // SBLO: the design line's own values (P itself without line overrides)
          const B = window.SBDReportData.compute(Pv, pg); r.B = B; Object.assign(r.err, B.err); r.an = B.an || null; r.spl = B.spl || null; r.fat = B.fat || null;
          try { r.gov = window.SBDReportBuild.model(B).gov; } catch (e) { r.err.sum = e.message; } } catch (e) { r.err.all = e.message; }
        try { const w = window.SBDWeldsUI.build({ P, g: pg }); if (w.err) r.err.wt = w.err; else r.wt = w; } catch (e) { r.err.wt = e.message; }
        out.pg[pg] = r; });
    } finally { if (AN) AN.analyzeGirder = orig; }
    out.ln = G.girders.map((g, i) => lineResults(P, G, out, i));   // SBLINE
    return out;
  }
  /* lineResults(P, G, RS, i) (SBLINE, 2026-12-29, engineer: "the typical girder should really only be for the plate geometry"): the results of girder
     line i: its plate girder worked on that line (SBDModel.atLine: the line's own dead-load shares, distribution factors, b_eff and
     cross-frame loads, as the Summary tab checks it): { line, pg, B, an, fat, gov, err }; the field splices (spl) and the flange transitions (wt)
     stay the type's (RS.pg). The type's design line: RS.pg's own results. */
  function lineResults(P, G, RS, i) {
    const g = G.girders[i], pg = g.pg, q = RS.pg[pg], MD = window.SBDModel, dl = MD && MD.designLine && P.girders[pg] ? MD.designLine(P, P.girders[pg]) : i;
    if (!MD || !MD.atLine || !P.girders[pg] || i === dl) return { ...q, line: i };
    const r = { pg, line: i, err: { ...(q.err.spl ? { spl: q.err.spl } : {}), ...(q.err.wt ? { wt: q.err.wt } : {}) }, spl: q.spl, wt: q.wt };
    try { const B = window.SBDReportData.compute(MD.atLine(P, pg, i), pg); r.B = B; Object.assign(r.err, B.err); r.an = B.an || null; r.fat = B.fat || null;
      try { r.gov = window.SBDReportBuild.model(B).gov; } catch (e) { r.err.sum = e.message; } } catch (e) { r.err.all = e.message; }
    return r;
  }
  /* resultsAsync(P, G, onStep) (AUTO, 2026-11-09): results() one plate girder at a time, yielding to the page between them (a timer), so that
     the page stays responsive and shows the progress; onStep(done, total) before each girder. The same calls in the same order with the same
     memo as results(): the same results. Returns a Promise of results()'s value. */
  function resultsAsync(P, G, onStep) {
    const AN = window.SBDAnalysis, out = { pg: {}, pgs: [] };
    const pgs = [...new Set(G.girders.map(g => g.pg))]; out.pgs = pgs;
    const orig = AN && AN.analyzeGirder, memo = new Map();
    const wrap = (P_, gi, o) => { if (P_ !== P) return orig(P_, gi, o); const k = gi + '|' + JSON.stringify(o || {}); if (!memo.has(k)) memo.set(k, orig(P_, gi, o)); return memo.get(k); };
    const one = pg => { const r = { pg, err: {} };
      try { const B = window.SBDReportData.compute(window.SBDModel && window.SBDModel.atLine && P.girders[pg] ? window.SBDModel.atLine(P, pg, window.SBDModel.designLine(P, P.girders[pg])) : P, pg); r.B = B; Object.assign(r.err, B.err); r.an = B.an || null; r.spl = B.spl || null; r.fat = B.fat || null;
        try { r.gov = window.SBDReportBuild.model(B).gov; } catch (e) { r.err.sum = e.message; } } catch (e) { r.err.all = e.message; }
      try { const w = window.SBDWeldsUI.build({ P, g: pg }); if (w.err) r.err.wt = w.err; else r.wt = w; } catch (e) { r.err.wt = e.message; }
      out.pg[pg] = r; };
    return new Promise(res => { let i = 0;
      const np = pgs.length, nt = np + G.girders.length; out.ln = [];   // SBLINE: the types, then every girder line
      const next = () => { if (i >= nt) { res(out); return; } if (onStep) onStep(i, nt);
        setTimeout(() => { if (i >= np) out.ln.push(lineResults(P, G, out, i - np)); else { if (AN) AN.analyzeGirder = wrap; try { one(pgs[i]); } finally { if (AN) AN.analyzeGirder = orig; } } i++; next(); }, 0); };
      next(); });
  }
  const resOf = (C, g) => (C.RS && ((C.RS.ln && C.RS.ln[g.i]) || (C.RS.pg && C.RS.pg[g.pg]))) || null;   // SBLINE: the girder line's own results
  /* lineGroups(C) (SBLINE): the girders whose results are the same to 0.1 % (Strength I moments and shears, dead-load deflections, reactions), of
     one type and both exterior or both interior: [[girder, ...], ...], so that a diagram sheet serves the girders it is true of */
  const GTOL = 1e-3;
  function lineGroups(C) {
    const sig = g => { const r = resOf(C, g), A = r && r.an; if (!A) return null; const E = env(A, C.P), xs = tenths(A.sup).map(t => t.x), s = A.st, c = A.camber;
      return [xs.map(x => at(A.x, E.Mp, x)), xs.map(x => at(A.x, E.Mn, x)), xs.map(x => at(A.x, E.MDC1, x)), xs.map(x => at(A.x, E.MSD, x)), xs.map(x => at(c.x, c.total, x)), xs.map(x => at(c.x, c.wet, x)),
        A.sup.flatMap((_, k) => [s.DC1.R[k], s.DC2.R[k], s.DW.R[k], A.llR ? A.llR[k].max : 0, A.llR ? A.llR[k].min : 0, A.pl && A.pl.R ? A.pl.R[k].max : 0]), [Math.max(...E.V.Sx), Math.min(...E.V.Sn)]]; };
    const like = (a, b) => a.every((v, i) => { const w = b[i]; if (v.length !== w.length) return false; const m = Math.max(1e-9, ...v.map(Math.abs), ...w.map(Math.abs)); return v.every((q, j) => Math.abs(q - w[j]) <= GTOL * m); });
    const out = []; C.G.girders.forEach(g => { const s = sig(g), q = out.find(o => o.pg === g.pg && o.ext === g.ext && (s && o.s ? like(o.s, s) : !s && !o.s)); if (q) q.g.push(g); else out.push({ pg: g.pg, ext: g.ext, s, g: [g] }); });
    return out.map(q => q.g);
  }
  const labsOf = gs => { const o = []; gs.forEach(g => { const b = o[o.length - 1]; if (b && g.i === b[b.length - 1].i + 1) b.push(g); else o.push([g]); });   // three or more in a row as a range: G1, G3-G9
    return o.map(b => b.length > 2 ? `${b[0].label}-${b[b.length - 1].label}` : b.map(g => g.label).join(', ')).join(', '); };
  const toOwn = (G, i, x) => window.SBDFraming.toG(G.FR, i, G.sup, x);
  const linesOf = (G, pg) => G.girders.filter(g => g.pg === pg).map(g => g.label);
  /* linear interpolation of arr at x on the stations xs */
  function at(xs, arr, x) { let i = 0; while (i < xs.length - 2 && xs[i + 1] < x - 1e-9) i++; const t = Math.max(0, Math.min(1, (x - xs[i]) / ((xs[i + 1] - xs[i]) || 1))); return arr[i] * (1 - t) + arr[i + 1] * t; }
  /* tenth points of each span on the analysis stations (centerline spans) */
  const tenths = sup => { const out = []; for (let k = 0; k < sup.length - 1; k++) for (let q = 0; q <= 10; q++) { if (k > 0 && q === 0) continue; out.push({ k, q, x: sup[k] + q / 10 * (sup[k + 1] - sup[k]) }); } return out; };
  const ptName = t => `SPAN ${t.k + 1} ${t.q === 0 ? '0.0L' : t.q === 10 ? '1.0L' : '0.' + t.q + 'L'}`;
  /* the envelopes of an analysis result A (engine/analysis.js): Strength I with engine/flexure.js envelopeStrI and the Flexure tab's factors
     (AASHTO LRFD 10th Ed. Table 3.4.1-1), applied to moments and to the shears just left and right of each station. sb-ped-owner PR
     (2026-10-30): with the project P, the owner load rules η, m (OWN6/OWN7, factorsOwner, as engine/flexure.js and GirderDetail) and LL+IM
     with the pedestrian load once (SBDAnalysis.llPL), m kept off the pedestrian part (GD45: LL + PL − PL + PL/m). */
  function env(A, P) {
    const FX = window.SBDFlexure, OW = window.SBDOwners, own = (P && P.ownerRules) || null, lf = OW && own ? OW.loadFactors(own.owner, own.eta, ((P.xs || {}).nb) || 0) : null;
    const G = lf && FX.factorsOwner ? FX.factorsOwner(lf) : FX.factors(), st = A.st, N = A.x.length, z = A.x.map(() => 0), u = o => (o ? o : null);
    const Lq = A.ll && window.SBDAnalysis && window.SBDAnalysis.llPL ? window.SBDAnalysis.llPL(A) : A.ll, Q = Lq && Lq.pl, mO = +G.m > 0 ? +G.m : 1;
    const ll = !Lq ? null : !Q || mO === 1 ? Lq : Object.fromEntries(['Mpos', 'Mneg', 'VLpos', 'VLneg', 'VRpos', 'VRneg'].map(k => [k, Lq[k].map((v, i) => v - Q[k][i] + Q[k][i] / mO)]));
    const comb = (i, k, LLp, LLn) => FX.envelopeStrI({ DC1: st.DC1[k][i], DC2: st.DC2[k][i], DW: st.DW[k][i], LLp, LLn, UT: u(st.UT) ? st.UT[k][i] : 0, UF: u(st.UF) ? st.UF[k][i] : 0 }, G);
    const M = A.x.map((_, i) => comb(i, 'M', ll ? ll.Mpos[i] : 0, ll ? ll.Mneg[i] : 0));
    const VL = A.x.map((_, i) => comb(i, 'VL', ll ? ll.VLpos[i] : 0, ll ? ll.VLneg[i] : 0)), VR = A.x.map((_, i) => comb(i, 'VR', ll ? ll.VRpos[i] : 0, ll ? ll.VRneg[i] : 0));
    const two = a => A.x.flatMap((_, i) => [a.L[i], a.R[i]]), xv = A.x.flatMap(x => [x, x]);
    const V = { x: xv, DC: two({ L: st.DC1.VL.map((v, i) => v + st.DC2.VL[i]), R: st.DC1.VR.map((v, i) => v + st.DC2.VR[i]) }), DW: two({ L: st.DW.VL, R: st.DW.VR }),
      LLp: Lq ? two({ L: Lq.VLpos, R: Lq.VRpos }) : xv.map(() => 0), LLn: Lq ? two({ L: Lq.VLneg, R: Lq.VRneg }) : xv.map(() => 0), Sx: two({ L: VL.map(q => q.max), R: VR.map(q => q.max) }), Sn: two({ L: VL.map(q => q.min), R: VR.map(q => q.min) }) };
    return { x: A.x, N, G, Mp: M.map(q => q.max), Mn: M.map(q => q.min), MDC1: st.DC1.M, MSD: st.DC2.M.map((v, i) => v + st.DW.M[i]), LLp: Lq ? Lq.Mpos : z, LLn: Lq ? Lq.Mneg : z,   // unfactored LL+IM (+ PL) as shown; ll: the m-adjusted values the combinations use
     
      FMp: A.fat ? A.fat.Mpos : z, FMn: A.fat ? A.fat.Mneg : z, MSv: A.x.map((_, i) => st.DC1.M[i] + st.DC2.M[i] + st.DW.M[i] + G.sll * (ll ? ll.Mpos[i] : 0)), MSvN: A.x.map((_, i) => st.DC1.M[i] + st.DC2.M[i] + st.DW.M[i] + G.sll * (ll ? ll.Mneg[i] : 0)), V };
  }

  /* ---------- quantities (SB2-DW10): plates, stiffeners, splices, studs, welds of this project ---------- */
  /* weld size of a plate segment as the Welds tab takes it (engine/welds.js fromDemands): the entered size, else the minimum for the
     thickest of the flanges and the web (Table 6.13.3.4-1) */
  const fwSize = (P, s) => { const w = (P.welds || {}).w; return w === '' || w == null ? window.SBDWelds.wMinFor(Math.max(s.topT, s.botT, s.tw)) : +w; };
  const rlA = s => (window.SBDRolled ? window.SBDRolled.wtA(s) : null);   // ROLL (2026-11-23): the weight area of a rolled segment (W / (490/144)); null for a plate segment
  function quantities(G, RS) {
    const P = G.P, T = ((G.stf || {}).transverse || {}).types || {}, Bt = ((G.stf || {}).bearing || {}).types || {}, rows = [], welds = [];
    let lb = 0, nCp = 0, nSt = 0, nBs = 0, nJk = 0, nSpl = 0, nBolt = 0, nStud = 0, okBolt = true; const jks = DW().jackMarks(G);
    const fw = new Map(), add = (k, w, lines, L) => { const key = `${k}|${w}`, q = fw.get(key) || { k, w, lines, L: 0 }; q.L += lines * L; fw.set(key, q); };   // L: total weld length (lines x welded length), in
    const zonesOf = g => (P.studs && P.studs.zones && P.studs.zones.length) ? P.studs.zones : ((resOf({ RS }, g) || {}).fat || {}).SR ? resOf({ RS }, g).fat.SR.zones : [];
    G.girders.forEach(g => {
      g.segs.forEach(s => { const L = (s.s1 - s.s0) * 12; lb += L * (rlA(s) || (s.topB * s.topT + s.botB * s.botT + s.D * s.tw)) * GAM; if (!rlA(s)) add('FLANGE-TO-WEB FILLET WELDS (2 PER FLANGE)', fwSize(P, s), 4, L); });   // ROLL (2026-11-23): a rolled segment at its tabulated weight, and without flange-to-web welds
      const D = g.Dmax, cp = T.B || { bt: 6, tp: 0.5, w: 0.25, c: 1, sides: '1' }, ts = T.A || cp, sd = t => (String(t.sides) === '2' ? 2 : 1);
      nCp += g.cps.length; add('CONNECTION PLATE-TO-WEB FILLET WELDS', +cp.w || 0.25, 2, g.cps.length * (D - 2 * (+cp.c || 1))); add('CONNECTION PLATE-TO-FLANGE FILLET WELDS', +cp.w || 0.25, 4, g.cps.length * Math.max(0, (+cp.bt || 6) - (+cp.c || 1)));
      nSt += g.stiff.length * sd(ts); add('INTERMEDIATE STIFFENER-TO-WEB FILLET WELDS', +ts.w || 0.25, 2, g.stiff.length * sd(ts) * (D - (+ts.c || 1) - (+ts.gap || 0)));
      g.bear.forEach((b, k) => { const t = (k === 0 || k === g.bear.length - 1 ? Bt.A : Bt.B) || { np: 1, bt: 7, c: 1, w: 0.3125, conn: 'milled' }, n = 2 * Math.max(1, Math.round(+t.np || 1)); nBs += n;
        add('BEARING STIFFENER-TO-WEB FILLET WELDS', +t.w || 0.3125, 2, n * (D - 2 * (+t.c || 1))); const Lf = n * Math.max(0, (+t.bt || 7) - (+t.c || 1));
        // BSDET (2026-12-12): the top end fillet welded to the top flange on both faces of each plate, the stiffener-to-web weld size (engineer
        // 2026-12-12); the bottom end as the Stiffeners tab sets it (conn: 'milled' | 'cjp' | 'fillet'; before: a test of 'weld', a value the
        // model never has, so a CJP or fillet welded bottom end was never listed): CJP one line, its weld metal by the single-bevel 45 deg
        // groove of the plate thickness, t^2/2 per inch (no root opening or reinforcement)
        add('BEARING STIFFENER-TO-TOP FLANGE FILLET WELDS', +t.w || 0.3125, 2, Lf);
        if (t.conn === 'cjp') add('BEARING STIFFENER-TO-BOTTOM FLANGE CJP GROOVE WELDS', +t.tp || 0.875, 1, Lf);
        else if (t.conn === 'fillet') add('BEARING STIFFENER-TO-BOTTOM FLANGE FILLET WELDS', +t.w || 0.3125, 2, Lf); });
      // SBJACK2: the jacking stiffeners (a jack under the girder), detailed and welded as the bearing stiffeners
      jks.forEach(m => { const t = m.t, n = 2 * t.np, Lf = n * Math.max(0, t.bt - t.c); nJk += n; add('JACKING STIFFENER-TO-WEB FILLET WELDS', t.w, 2, n * (D - 2 * t.c)); add('JACKING STIFFENER-TO-TOP FLANGE FILLET WELDS', t.w, 2, Lf);
        if (t.conn === 'cjp') add('JACKING STIFFENER-TO-BOTTOM FLANGE CJP GROOVE WELDS', t.tp, 1, Lf); else if (t.conn === 'fillet') add('JACKING STIFFENER-TO-BOTTOM FLANGE FILLET WELDS', t.w, 2, Lf); });
      nSpl += g.spl.length; g.spl.forEach((_, k) => { const R = DW().splR(RS, g, k); if (!R) { okBolt = false; return; } nBolt += ['top', 'bot'].reduce((a, f) => a + 4 * R.fl[f].nr * R.fl[f].nl, 0) + 2 * R.web.bolts.length; });
      zonesOf(g).forEach(z => { const x1 = Math.max(nm(z.x1), 0), x2 = Math.min(nm(z.x2), G.sup[G.sup.length - 1]); if (!(x2 > x1) || !(+z.p > 0)) return; const L = (toOwn(G, g.i, x2) - toOwn(G, g.i, x1)) * 12; nStud += Math.floor(L / +z.p + 1) * Math.max(1, +z.nr || 1); });
    });
    const tr = []; (RS ? RS.pgs : []).forEach(pg => { const w = RS.pg[pg].wt; if (w) w.R.tr.forEach(r => G.girders.filter(g => g.pg === pg).forEach(() => tr.push(r))); });
    const n0 = v => (Math.round(+v) || 0).toLocaleString('en-US');   // QA2 (2026-11-09): the quantities with thousands separators (435,385 LB; same rounding as before)
    rows.push(['GIRDER PLATES, STRUCTURAL STEEL (NO DETAIL ALLOWANCE)', n0(lb), 'LB'], ['CONNECTION PLATES', n0(nCp), 'EA'], ['INTERMEDIATE TRANSVERSE STIFFENERS', n0(nSt), 'EA'], ['BEARING STIFFENER PLATES', n0(nBs), 'EA'], ...(nJk ? [['JACKING STIFFENER PLATES', n0(nJk), 'EA']] : []),
      ['FIELD SPLICES (ALL GIRDERS)', n0(nSpl), 'EA']);
    if (nSpl) rows.push(['H.S. BOLTS AT FIELD SPLICES', okBolt ? n0(nBolt) : 'SPLICES NOT DESIGNED', okBolt ? 'EA' : '']);
    rows.push(['SHEAR STUDS', n0(nStud), 'EA']); if (RS) rows.push(['SHOP FLANGE BUTT SPLICES (CJP)', n0(tr.length), 'EA']);
    [...fw.values()].filter(q => q.L > 1e-9).forEach(q => welds.push({ ...q, Lft: q.L / 12, wt: q.w * q.w / 2 * q.L * GAM }));
    return { rows, welds, lb, nStud, nBolt, nSpl, tr };
  }

  /* ---------- weld symbol (GirderDetail dxfWeld): leader to (x, y), reference line, fillet triangle(s) or CJP groove, size ---------- */
  /* SBXS (2026-11-10): o (optional; the typical section only): { rise (the reference line's height above y; negative: below; default 3 h),
     wrap (the note on a second line under the reference line, from the leader's end) }. Without o: as before. */
  /* SBSHT (2026-12-29): a leftward symbol placed by o: the reference line long enough for the size left of the fillet (5/16" ran into the note at the line's end) */
  const weldL = (D, size, dir) => dir < 0 && size ? Math.max(5 * D.h, 2.6 * D.h + DW().fit.txW(size, D.th ? D.th(0.75 * D.h) : 0.75 * D.h)) : 5 * D.h;
  function weld(D, l, x, y, size, both, type, note, dir, o) {
    o = o || {}; type = type || 'fillet'; dir = dir || 1; const h = D.h, rx = x + dir * (o.cmp ? o.cmp.lead : 3 * h), ry = y + (o.rise == null ? 3 * h : o.rise);   // CAD-5: o.cmp { lead, L } (paper B, a bay narrower than the symbol): the leader and line that long, the symbol mid-line, the size in the note
    // CAD-4 (2026-12-13): paper D (without o), the symbol at least the size text's floored width + 1.5 h along the line, the line 2.25 h past it
    const off = D.th && size && o.rise == null ? Math.max(2.75 * h, 1.5 * h + DW().fit.txW(size, D.th(0.75 * h))) : 2.75 * h, L = o.cmp ? o.cmp.L : o.rise != null ? weldL(D, size, dir) : off === 2.75 * h ? 5 * h : off + 2.25 * h; let x1 = rx + dir * L;
    D.line(l, x, y, rx, ry); D.line(l, rx, ry, x1, ry); DW().arrow(D, l, [x, y], [rx, ry]);   // LDRA (2026-12-02): the arrowhead along the leader, filled (was two 0.67 h lines at 45 degrees)
    const mx = o.cmp ? rx + dir * L * 0.5 : o.rise != null && dir < 0 ? rx - 2 * h : off === 2.75 * h ? rx + dir * L * 0.55 : rx + dir * off, s = 0.8 * h;
    const sym = up => type === 'cjp' ? D.pline(l, [[mx - s / 2, ry + up * s], [mx, ry], [mx + s / 2, ry + up * s]], false) : D.pline(l, [[mx, ry], [mx, ry + up * s], [mx + s, ry]], true);
    if (o.edge != null && note) { const w = DW().fit.txW(note, D.th(0.7 * h)), xn = x1 + 0.4 * h; if (xn < o.edge + 0.4 * h && xn + w > o.edge - 0.3 * h) { D.line(l, x1, ry, o.edge + 0.5 * h, ry); x1 = o.edge + 0.5 * h; } }   // SBSET: o.edge, a line the note would cross: the symbol's line runs past it, the note beyond
    sym(-1); if (both) sym(1); if (size && !o.cmp) D.text(l, o.rise != null && dir < 0 ? mx - 0.4 * h : mx - (dir > 0 ? 1.2 : -1.2) * h, ry - 1.2 * h, h * 0.75, size, 2);
    if (both && size && !o.cmp && o.rise == null) D.text(l, mx - (dir > 0 ? 1.2 : -1.2) * h, ry + 0.35 * h, h * 0.75, size, 2);   // SBSHT: the size on both sides of the line (AWS A2.4)   // SBXS (with o): leftwards, the size left of the fillet, not on it
    if (note && o.wrap) D.text(l, rx, ry - 2.4 * h, h * 0.7, note, dir > 0 ? 0 : 2);
    else if (note) D.text(l, dir > 0 ? x1 + 0.4 * h : x1 - 0.4 * h, ry - 0.35 * h, h * 0.7, note, dir > 0 ? 0 : 2);
  }
  const sheetNo = (C, pre) => { if (C.o && C.o.set && !C.list.length) return 'SHEET 00'; const i = C.list.findIndex(t => t.split('; ').some(q => (pre.test ? pre.test(q) : q.startsWith(pre)))); return i >= 0 ? `SHEET ${i + 1}` : ''; };   // SBSET: a stand-in of the same width while a set's sheets are being arranged   // CAD-3: a combined sheet's title lists its parts ("; ")

  /* ---------- cover and sheet index (dxfCover) ---------- */
  function cover(D, C) {
    const h = D.h, l = D.layer('ANNO-TEXT', 7), tb = D.layer('TABL', 7), G = C.G, pj = C.P.project || {}, T = DW().table, c0 = D.mark();
    /* CAD-5 (2026-12-13): paper B, where the cover does not fit with 0.125 in text, two sheets (C.part): 1, the title and index rows 1 to C.m;
       2, the rest of the index ("(CONTINUED)"), the revisions and the drawings not in the set */
    const p2 = C.part === 2, y0 = p2 ? 10 * h : 0;
    const MT0 = { t: 'table', cols: ['NOT GENERATED', 'REASON'], rows: C.miss, title: 'DRAWINGS NOT IN THIS SET' }, MT = isB(C) && C.miss.length ? colSplit(MT0, 14.75)[0] : MT0;   // CAD-5: paper B, long reasons in lines (colSplit)
    if (!p2) { D.text(l, 0, 0, 3 * h, str(pj.name || 'BRIDGE').toUpperCase()); D.text(l, 0, -4 * h, 1.6 * h, `STEEL GIRDER SUPERSTRUCTURE${{ P: ': PLANS', D: ': DESIGN SHEETS' }[C.o.set] || ''}`);
    D.text(l, 0, -6.5 * h, h, `${G.spans.length} SPAN${G.spans.length > 1 ? 'S' : ''} (${G.spans.map(f2).join(' + ')} FT), ${G.nb} GIRDERS, SKEW ${G.skews.map(f2).join(' / ')} DEG.`);
    { const cl = window.SBDModel && window.SBDModel.clientName ? window.SBDModel.clientName(C.P) : ''; if (cl) D.text(l, 0, -8.3 * h, h, 'CLIENT / OWNER: ' + str(cl).toUpperCase()); } }   // blank for AASHTO with no client name: the sheet is unchanged
    const rowsI = C.list.map((s, i) => [String(i + 1), s]).slice(p2 ? C.m : 0, C.part === 1 ? C.m : undefined), AH = AREA_H(C.o.paper) * D.k;   // SBTB: paper B 7.75 in
    /* SBELB (2026-12-04): paper B, the sheet index in as many columns (up to 4) as it takes for the cover to fit the drawing area (the index
       and the list of drawings not in the set ran into the title block, the sheet at 1" = 100'-0"); paper D as before */
    for (let nc = 1; ; nc++) { const j0 = D.mark(); let t;
      if (!isB(C)) t = T(D, tb, 0, -10 * h, ['SHEET', 'TITLE'], rowsI, 'SHEET INDEX');
      else { const per = Math.ceil(rowsI.length / nc); let x = 0, y = 0, xl = 0, yl = 0;
        for (let c = 0; c < nc; c++) { const ti = c || p2 ? 'SHEET INDEX (CONTINUED)' : 'SHEET INDEX', tq = colSplit({ t: 'table', cols: ['SHEET', 'TITLE'], rows: rowsI.slice(c * per, (c + 1) * per), title: ti }, (14.75 - (nc - 1) * 4 * TXB) / nc)[0];   // CAD-5: long titles in lines, each column within its share of 14.75 in
          const q = T(D, tb, x, -10 * h + y0, tq.cols, tq.rows, tq.title); xl = x; yl = q.y; x += q.w + 4 * h; y = Math.min(y, q.y); }
        t = { w: x - 4 * h, y, xl, yl }; }
      if (C.part === 1) { const b1 = D.bbox(c0); if (nc >= 4 || (b1[3] - b1[1] <= AH && b1[2] - b1[0] <= (PAPER.B[0] - 2.25) * D.k)) break; D.E.length = j0; continue; }
      const i0 = D.mark(); const RV = [['REV.', 'DATE', 'DESCRIPTION', 'BY'], [['0', C.date, 'ISSUED FROM STEEL BRIDGE DESIGN', str(pj.designer || '')], ['', '', '', ''], ['', '', '', ''], ['', '', '', '']], 'REVISIONS'];
      if (C.o.set && isB(C)) { let r = T(D, tb, t.w + 10 * h, -10 * h + y0, ...RV); if (t.w + 10 * h + r.w > 14.75 * D.k) { D.E.length = i0; r = T(D, tb, 0, t.y - 2 * h, ...RV); }   // SBSET: paper B, the revisions beside the index or under it, the list under both
        if (C.miss.length) T(D, tb, 0, Math.min(t.y, r.y) - 2 * h, MT.cols, MT.rows, MT.title);
        const b3 = D.bbox(c0); if (nc >= 4 || (b3[3] - b3[1] <= AH && b3[2] - b3[0] <= 14.75 * D.k)) break; D.E.length = j0; continue; }
      const mt = C.miss.length ? T(D, tb, 0, t.y - 2 * h, MT.cols, MT.rows, MT.title) : null;
      /* GSEC (2026-12-01): where the index and the list of drawings not in the set are together taller than the paper's drawing area (the
         girder section sheets lengthen the index; paper B without results), the list goes under the revisions instead (else the cover fits no
         scale; only with those sheets in the set, so that a set without them is as before); otherwise as before */
      const bb = D.bbox(c0), tall = C.miss.length && C.list.some(q => /^GIRDER SECTION AND LOADS/.test(q)) && bb[3] - bb[1] > AH; if (tall) D.E.length = i0;
      // paper B with the index in columns: the revisions under its last column (beside it they ran past the drawing area's width)
      const rX = isB(C) && nc > 1 ? t.xl : (C.o.set && mt && !tall ? Math.max(t.w, mt.w) : t.w) + 10 * h, rY = isB(C) && nc > 1 ? t.yl - 2 * h : -10 * h + y0;
      const R = T(D, tb, rX, rY, ...RV);
      if (tall) T(D, tb, rX, R.y - 2 * h, MT.cols, MT.rows, MT.title);
      const b2 = D.bbox(c0); if (!isB(C) || nc >= 4 || (b2[3] - b2[1] <= AH && b2[2] - b2[0] <= (PAPER.B[0] - 2.25) * D.k)) break; D.E.length = j0; }
  }

  /* ---------- erection diagram, shipping pieces, girder layout (dxfErect) ---------- */
  const wtAt = (S, a, b) => S.reduce((v, s) => v + Math.max(0, Math.min(b, s.s1) - Math.max(a, s.s0)) * 12 * (rlA(s) || (s.topB * s.topT + s.botB * s.botT + s.D * s.tw)), 0) * GAM / 1000;
  /* SBFLIP (2026-11-10, engineer): drawn as the framing plan (DW.plan), G1 at the top, G_nb at the bottom, stations to the right:
     Y(y) = (y_nb − y)·12; the support lines run past G1 and G_nb by 2h, the FS marks below G_nb, the title above G1, the tables below */
  function erect(D, C) {
    const iE = D.mark(), G = C.G, FR = G.FR, h = D.h, ly = { g: D.layer('GRDR-CNTR', 8), b: D.layer('BRNG-CNTR', 8), s: D.layer('SPLC', 1), t: D.layer('ANNO-TEXT', 7), tb: D.layer('TABL', 7) }, cl = D.ltype('CENTER'), X = x => x * 12, nb = G.nb, Y = y => (G.ys[nb - 1] - y) * 12, T = DW().table;
    G.sup.forEach((_, k) => { const ax = X(FR.xb(k, 0)), ay = Y(G.ys[0]), bx = X(FR.xb(k, nb - 1)), by = Y(G.ys[nb - 1]), L = Math.hypot(bx - ax, by - ay) || 1, ux = (bx - ax) / L, uy = (by - ay) / L, ex = 2 * h;   // SBFLIP: run on past G1 and G_nb along the line (true skew)
      D.line(ly.b, ax - ux * ex, ay - uy * ex, bx + ux * ex, by + uy * ex, cl); });
    // SBALLOW (2026-11-24): each girder's pieces with the detail allowance its analysis uses (SBDAnalysis.allowOf of its plate girder: the
    // girder loads, else xs.allow of the loads module, else the Analysis setting); before, the Analysis setting steelAllowPct for every girder
    const alPg = {}, alOf = g => { if (!(g.pg in alPg)) alPg[g.pg] = +(window.SBDAnalysis ? window.SBDAnalysis.allowOf(C.P, g.pg).pct : 0) || 0; return alPg[g.pg]; };
    G.girders.forEach(alOf); const als = [...new Set(Object.values(alPg))], one = als.length <= 1, allow = one ? (als[0] || 0) : null;
    const Lc = n => String.fromCharCode(65 + n), pcs = [];
    // CADOV (2026-12-11): a piece mark at the point of its piece nearest the middle that no support line crosses (skewed supports, a piece over a
    // pier: the mark on the support line before); the band of the text (0.9h tall) against each support line's x over that band
    const supSeg = G.sup.map((_, k) => { const ax = X(FR.xb(k, 0)), ay = Y(G.ys[0]), bx = X(FR.xb(k, nb - 1)), by = Y(G.ys[nb - 1]); return { ax, ay, bx, by }; });
    const markX = (xa, xb, y0, mk) => { const hh = 0.9 * h, w = DW().fit.txW(mk, hh), m = 0.25 * h, y1 = y0 - 0.1 * hh, y2 = y0 + 0.82 * hh, mid = (xa + xb) / 2;
      const iv = supSeg.map(S => { const at = yy => Math.abs(S.by - S.ay) < 1e-9 ? S.ax : S.ax + (S.bx - S.ax) * (yy - S.ay) / (S.by - S.ay), u = at(y1), v = at(y2); return [Math.min(u, v) - m, Math.max(u, v) + m]; });
      const ok = cx => cx - w / 2 >= xa + m && cx + w / 2 <= xb - m && iv.every(([u, v]) => cx + w / 2 < u || cx - w / 2 > v);
      if (ok(mid)) return mid; for (let i = 1, st = 0.25 * h; i * st <= (xb - xa) / 2; i++) { if (ok(mid + i * st)) return mid + i * st; if (ok(mid - i * st)) return mid - i * st; }
      return mid; };
    G.girders.forEach((g, i) => { const S = g.segs, beg = S[0].s0, end = S[S.length - 1].s1, cuts = [beg, ...g.spl, end];
      D.line(ly.g, X(g.x0 + beg), Y(g.y), X(g.x0 + end), Y(g.y));
      for (let q = 0; q < cuts.length - 1; q++) { const mk = `${g.label}-${Lc(q)}`, w = wtAt(S, cuts[q], cuts[q + 1]); pcs.push([mk, g.label, dFI(X(cuts[q] - beg)), dFI(X(cuts[q + 1] - beg)), dFI(X(cuts[q + 1] - cuts[q])), f2(w), f2(w * (1 + alOf(g) / 100)) + (one ? '' : ` (${fPct(alOf(g))}%)`)]);
        D.text(ly.t, markX(X(g.x0 + cuts[q]), X(g.x0 + cuts[q + 1]), Y(g.y) + 0.5 * h, mk), Y(g.y) + 0.5 * h, h * 0.9, mk, 1); }
      g.spl.forEach((s, k) => { D.line(ly.s, X(g.x0 + s), Y(g.y) - h, X(g.x0 + s), Y(g.y) + h); if (i === nb - 1) D.text(ly.t, X(g.x0 + s), Y(g.y) - 2.9 * h, h * 0.9, `FS${k + 1}`, 1); }); });
    const xr = Math.min(...G.sup.map((_, k) => Math.min(X(FR.xb(k, 0)), X(FR.xb(k, nb - 1))))), BW = DW().bwName(G);
    // SBELB (2026-12-04): paper B, the note in lines 9 in wide (it was 12.4 in), the title raised by the added lines; paper D as before
    const eN = `PIECE MARKS SHOWN. SUGGESTED SEQUENCE: SET THE PIECES OF ADJACENT GIRDERS IN PAIRS${G.splices.length ? ',' : ' AND'} INSTALL ${BW}S BETWEEN THEM${G.splices.length ? ', AND COMPLETE FIELD SPLICES' : ''} BEFORE RELEASING THE CRANE; ERECTION PLAN BY THE CONTRACTOR.`;
    const eL = isB(C) ? wrapLines(eN, 0.8 * h, 9 * D.k) : [eN], up = (eL.length - 1) * 1.2 * h;
    eL.forEach((q, i) => D.text(ly.t, xr, Y(G.ys[0]) + 5.3 * h + up - i * 1.2 * h, 0.8 * h, q));
    // MDSTY phase 5 (2026-12-10): the title and its scale under the diagram, centered on the support lines (before: above the note); the tables under them
    const xr2 = Math.max(...G.sup.map((_, k) => Math.max(X(FR.xb(k, 0)), X(FR.xb(k, nb - 1)))));
    const yTi = DW().vtitle(D, ly.t, (xr + xr2) / 2, D.bbox(iE)[1], 'ERECTION DIAGRAM');
    const y = Math.min(Y(G.ys[nb - 1]) - 6 * h, yTi - 1.5 * h), hv0 = Math.max(...pcs.map(p => +p[5])), heavy = pcs.some(p => +p[5] !== hv0) ? hv0 : NaN;   // SBSHT: marked only where the pieces differ
   
    const tot = G.girders.map(g => [g.label, f2(pcs.filter(p => p[1] === g.label).reduce((a, p) => a + +p[5], 0))]);
    const x00 = FR.xb(0, 0), wp = [];
    G.girders.forEach(g => { const S = g.segs, pts = [['BEG. GIRDER', g.x0 + S[0].s0], ...g.bear.map((b, k) => [`CL BRG. ${supName(k, g.bear.length)}`, g.x0 + b]), ...g.spl.map((s, k) => [`FS${k + 1}`, g.x0 + s]), ['END GIRDER', g.x0 + S[S.length - 1].s1]].sort((a, b) => a[1] - b[1]);
      pts.forEach(([n, x]) => wp.push([g.label, n, f2(x - x00), f2(g.y)])); });
    // SBELB (2026-12-04): the three tables as data (tabs); C.noTables (paper B): left off this sheet, on the sheets after it (build)
    const tabs = [{ cols: ['MARK', 'GIRDER', 'FROM', 'TO', 'LENGTH', 'PLATES (KIP)', one ? `WITH ${fPct(allow)}% DETAIL ALLOWANCE (KIP)` : 'WITH DETAIL ALLOWANCE (KIP; % BY GIRDER)'], rows: pcs.map(p => +p[5] === heavy ? [...p.slice(0, 6), p[6] + ' (HEAVIEST)'] : p), title: 'SHIPPING PIECES (STATIONS FROM GIRDER END; STEEL AT 490 PCF; ALLOWANCE OF THE ANALYSIS TAB)' },
      { cols: ['GIRDER', 'PLATE WEIGHT (KIP)'], rows: [...tot, ['TOTAL', f2(tot.reduce((a, r) => a + +r[1], 0))]], title: 'STEEL BY GIRDER' },
      { cols: ['GIRDER', 'POINT', 'X (FT)', 'Y (FT)'], rows: wp, title: `GIRDER LAYOUT: WORK POINTS ON GIRDER CL (ORIGIN AT CL BRG. ABUT. 1, G1; X ALONG GIRDERS, Y TOWARD G${nb})` }];
    /* MDSTY phase 3 (2026-12-10): the work point table in columns beside the other two (as many rows a column as the shipping pieces table,
       at least 12; its title once over them) where they fit the sheet's width together; else, as before, under them. Before: always under
       them (a bridge of 18 girders: a table of 72 rows, the sheet at 1" = 20'-0" to fit its height) */
    if (!C.noTables) { const i0 = D.mark(), T1 = T(D, ly.tb, xr, y, tabs[0].cols, tabs[0].rows, tabs[0].title);
      const x2 = xr + T1.w + 8 * h, T2 = T(D, ly.tb, x2, y, tabs[1].cols, tabs[1].rows, tabs[1].title), i1 = D.mark();
      const nr = Math.max(12, tabs[0].rows.length), W3 = tabs[2].rows, x3 = x2 + T2.w + 8 * h; let xc = x3;
      D.text(ly.tb, x3, y, h, tabs[2].title);
      for (let r = 0; r < W3.length; r += nr) xc += T(D, ly.tb, xc, y - 1.7 * h, tabs[2].cols, W3.slice(r, r + nr)).w + 3 * h;
      const b = D.bbox(i0), bD = D.bbox(iE), wAll = (Math.max(b[2], bD[2]) - Math.min(b[0], bD[0])) / D.k;
      if (W3.length > nr && wAll > AREA('D').aw) { D.E.length = i1;
        /* CAD-4 (2026-12-13): paper D (0.125 in text), the work point table in columns right of the diagram and the other two tables, from the
           diagram's top down to the tables' bottom, in as few columns as fit the sheet's width; else, as before, under the other two tables */
        const yT = Y(G.ys[0]) + 3 * h, yB = Math.min(T1.y, T2.y), xs = Math.max(D.bbox(i0)[2], xr2) + 8 * h, x0 = Math.min(D.bbox(i0)[0], bD[0]); let ok = false;   // under the note over the diagram
        for (let nc = 2; nc <= 6 && !ok; nc++) { const n2 = Math.ceil(W3.length / nc), iC = D.mark(); let xq = xs; D.text(ly.tb, xs, yT, h, tabs[2].title);
          for (let r = 0; r < W3.length; r += n2) xq += T(D, ly.tb, xq, yT - 1.7 * h, tabs[2].cols, W3.slice(r, r + n2)).w + 3 * h;
          const bq = D.bbox(iC); if (bq[1] >= yB - 1e-6 && (bq[2] - x0) / D.k <= AREA('D').aw) ok = true; else D.E.length = iC; }
        if (!ok) T(D, ly.tb, xr, yB - 2 * h, tabs[2].cols, tabs[2].rows, tabs[2].title); }
      else if (W3.length <= nr) { D.E.length = i1; T(D, ly.tb, x3, y, tabs[2].cols, tabs[2].rows, tabs[2].title); } }
    return { pcs, tabs };
  }

  /* MDSTY phase 4 (2026-12-10): paper D, the framing plan's two tables beside the plan (to its right, from its top) where the plan and the
     tables fit the drawing area together at the scale tried; else under it as before (SBDDrawings.plan). sheet() tries the scales from the
     largest, so the sheet gets the largest scale at which either arrangement fits */
  const planD = (G, RS) => (D, C) => { const i0 = D.mark(), k = D.k; DW().plan(G, D, { k, RS, noTables: true });
    const b = D.bbox(i0), h = D.h, tb = D.layer('TABL', 7), A = AREA('D'); let y = b[3];
    DW().planTables(G).forEach(t => { y = DW().table(D, tb, b[2] + 6 * h, y, t.cols, t.rows, t.title).y - h; });
    const b2 = D.bbox(i0), w = (b2[2] - b2[0]) / k, ht = (b2[3] - b2[1]) / k;
    if ((w <= A.aw && ht <= A.ah1) || (w <= A.aw2 && ht <= A.ah)) return;
    D.E.length = i0; DW().plan(G, D, { k, RS }); };

  /* ---------- girder elevation with the moment envelope, plate schedule and camber (DW.elevation + dxfElev) ---------- */
  /* SBELB (2026-12-04, engineer: on 11 x 17 "the girder elevation views are all screwed up"): C.part (paper B, see build) 'el' the elevation
     alone (its plate schedule unless C.noSched; the results note when there are no results), 'gr' the moment envelope and the camber diagram
     alone (their tables on the sheets after: camTabs); no part (paper D): the whole sheet as before */
  function elev(D, C) {
    const G = C.G, gi = C.gi, one = C.one, g = G.girders[gi], h = D.h, X = x => x * 12, T = DW().table, i0 = D.mark(), part = C.part;
    const wN = Math.max(X(g.bear[g.bear.length - 1] - g.bear[0]), 12 * D.k);   // CAD-4: paper D, the steel note and the envelope title in lines no wider than the girder (at least 12 in), so the camber tables fit beside the elevation
    // VEXEL (2026-12-10): paper D, the vertical scale exaggerated where the deepest web would be drawn under 0.5 in tall (DW().vexFor); paper B as before (its labels placed clear)
    if (part !== 'gr') DW().elevation(G, D, gi, part ? { k: D.k, RS: C.RS, noSched: !!C.noSched, noteW: 9 * D.k, compactH: 8, studRef: sheetNo(C, 'SHEAR CONNECTOR DETAILS') } : { k: D.k, RS: C.RS, vex: DW().vexFor(D.k, Math.max(...g.segs.map(s => +s.D || 0))) , ...(D.th ? { noteW: wN } : {}) });
    const ly = { t: D.layer('ANNO-TEXT', 7), tb: D.layer('TABL', 7), cb: D.layer('CAMB', 1), m: D.layer('DIAG-STR', 1), a: D.layer('DIAG-AXIS', 7) };
    let y = part === 'gr' ? 0 : D.bbox(i0)[1] - 4 * h;
    const r = resOf(C, g), A = r && r.an;
    if (!A) { if (part !== 'gr') D.text(ly.t, 0, y, h, 'MOMENT ENVELOPE AND CAMBER: RESULTS NOT CALCULATED (DRAWINGS TAB, CALCULATE RESULTS).'); return; }
    if (part === 'el') return;
    // Strength I moment envelope of this girder (its plate girder's analysis at the girder's own stations)
    if (A.ll) { const E = env(A, C.P), xs = A.x.map(x => toOwn(G, gi, x)), mx = Math.max(1e-6, ...E.Mp.map(Math.abs), ...E.Mn.map(Math.abs)), vs = 1.1 * D.k / mx, eT = `STRENGTH I MOMENT ENVELOPE, ${g.label} (KIP-FT; MAX. SOLID, MIN. DASHED; VERTICAL 1 IN. = ${f0(mx / 1.1)} KIP-FT). FULL DIAGRAMS: ${sheetNo(C, `ANALYSIS DIAGRAMS ${labsOf(lineGroups(C).find(q => q.includes(g)) || [g])} (`)}`, EL = D.th ? wrapLines(eT, D.th(h), wN) : [eT], y0 = y - 1.4 * D.k - 2 * h - (EL.length - 1) * 1.4 * h;
      D.line(ly.a, X(xs[0]), y0, X(xs[xs.length - 1]), y0); D.pline(ly.m, xs.map((x, i) => [X(x), y0 + E.Mp[i] * vs]), false); D.pline(ly.m, xs.map((x, i) => [X(x), y0 + E.Mn[i] * vs]), false, D.ltype('HIDDEN'));
      const clr = mkClr(); tenths(A.sup).forEach(t => { const v = at(A.x, E.Mp, t.x), x = X(toOwn(G, gi, t.x)); if (Math.abs(v) > 1 && clr(x, f0(v), h * 0.6)) D.text(ly.t, x, y0 + v * vs + 0.3 * h, h * 0.6, f0(v), 1); });
      A.sup.slice(1, -1).forEach(sx => { const v = at(A.x, E.Mn, sx); if (Math.abs(v) > 1) D.text(ly.t, X(toOwn(G, gi, sx)), y0 + v * vs - 1.1 * h, h * 0.6, f0(v), 1); });
      EL.forEach((q, i) => D.text(ly.t, 0, y0 + 1.25 * D.k + 0.5 * h + (EL.length - 1 - i) * 1.4 * h, h, q));   // CAD-4: paper D, wrapped (wN)
      y = y0 - 1.25 * D.k - 3 * h; }
    // camber tables: total dead-load deflection of every girder at the tenth points (each girder's plate girder), components of this girder
    const tn = tenths(A.sup), cam = gg => { const q = resOf(C, gg); return q && q.an ? q.an.camber : null; }, CT = camTabs(C, A);
    // CAD-4 (2026-12-13): paper D (D.th), the tables in a column right of the elevation, the camber diagram under the envelope (before:
    // the tables under the envelope; with 0.125 in text the stack no longer fitted the sheet's height)
    // (side by side, else one above the other, only where they fit the drawing area, 31.75 x 17.45 in; else under the envelope as before)
    const bb0 = D.bbox(i0); let side = false, T2, T3;
    const tabs = (tx, ty, col) => { T2 = { w: -6 * h, y: ty }; T3 = { y: ty }; if (part === 'gr') return;
      if (!one) T2 = T(D, ly.tb, tx, ty, CT[0].cols, CT[0].rows, CT[0].title);
      T3 = T(D, ly.tb, one ? tx : col ? tx : tx + T2.w + 6 * h, one || !col ? ty : T2.y - 2 * h, CT[CT.length - 1].cols, CT[CT.length - 1].rows, CT[CT.length - 1].title); };
    if (D.th && !part && !D.pB) for (const col of [false, true]) { const iT = D.mark(); tabs(bb0[2] + 3 * h, bb0[3] - h, col); const b = D.bbox(iT);
      if (b[2] - bb0[0] <= 31.75 * D.k && bb0[3] - b[1] <= 17.45 * D.k) { side = true; break; } D.E.length = iT; }
    if (!side) tabs(0, y);
    const c = A.camber;
    // camber diagram (largest ordinate plotted at 1.5 in)
    const list = one ? [g] : G.girders, mxC = Math.max(1e-6, ...list.map(q => { const cq = cam(q); return cq ? Math.max(...cq.total.map(Math.abs)) : 0; })), vs = 1.5 * D.k / mxC, yD = part === 'gr' || side ? y - 4.2 * h - 1.5 * D.k : Math.min(T2.y, T3.y) - 6 * h - 1.5 * D.k;
    D.text(ly.t, 0, yD + 1.5 * D.k + 3.2 * h, h, `CAMBER DIAGRAM, ${one ? g.label : 'ALL GIRDERS'} (ORDINATES x${f0(vs)}; VALUES FOR ${g.label})`);
    const xo = x => one ? X(toOwn(G, gi, x)) : X(x - A.sup[0]);
    camPlot(D, ly, C, list, g, xo, yD, vs);
  }
  /* the camber diagram: the curves of the girders of list, the ordinates and values of girder g at the tenth points; xo(x) the drawing x of an analysis station */
  function camPlot(D, ly, C, list, g, xo, yD, vs) {
    const h = D.h, A = resOf(C, g).an, c = A.camber;
    D.line(ly.cb, xo(c.x[0]), yD, xo(c.x[c.x.length - 1]), yD);
    list.forEach(q => { const r = resOf(C, q), cq = r && r.an && r.an.camber; if (cq) D.pline(ly.cb, cq.x.map((x, i) => [xo(x), yD + cq.total[i] * vs]), false); });
    const clrC = mkClr(); tenths(A.sup).forEach(t => { const x = xo(t.x), v = at(c.x, c.total, t.x); D.line(ly.cb, x, yD, x, yD + v * vs); if (Math.abs(v) > 0.005 && clrC(x, f2(v), h * 0.6)) D.text(ly.t, x, yD + v * vs + 0.5 * h, h * 0.6, f2(v), 1); });
  }

  /* the camber tables of the elevation sheet of C (girder C.gi; C.one: that girder alone): [all girders (not C.one), components of the girder]
     as { cols, rows, title } (SBELB: moved here unchanged from elev, which draws them; on paper B the sheets after the elevation) */
  function camTabs(C, A) {
    const G = C.G, g = G.girders[C.gi], X = x => x * 12, tn = tenths(A.sup), cam = gg => { const q = resOf(C, gg); return q && q.an ? q.an.camber : null; }, out = [];
    if (!C.one) out.push({ cols: ['POINT', 'FROM BRG. (CL SPANS)', ...G.girders.map(q => q.label)], rows: tn.map(t => [ptName(t), dFI(X(t.x - A.sup[0])), ...G.girders.map(q => { const c = cam(q); return c ? f2(at(c.x, c.total, t.x)) : '-'; })]),
      title: 'TOTAL DEAD LOAD DEFLECTION (IN, DOWNWARD) = CAMBER, EXCLUDING VERTICAL PROFILE; EACH GIRDER AT THE SAME FRACTION OF ITS SPAN' });
    const c = A.camber, cols = ['POINT', 'STEEL', 'DECK, HAUNCH, FORMS', 'DC2 + DW', ...(c.ut ? ['UTILITIES'] : []), 'TOTAL'];
    out.push({ cols, rows: tn.map(t => [ptName(t), f2(at(c.x, c.steel, t.x)), f2(at(c.x, c.wet, t.x)), f2(at(c.x, c.sd, t.x)), ...(c.ut ? [f2(at(c.x, c.ut, t.x))] : []), f2(at(c.x, c.total, t.x))]),
      title: `DEAD LOAD DEFLECTION COMPONENTS, ${g.label} (IN; ANALYSIS TAB)` });
    return out;
  }

  /* ---------- typical section, general notes, weld symbols, quantities (DW.section + dxfSection) ---------- */
  function section(D, C) {
    const G = C.G, h = D.h, i0 = D.mark(); DW().section(G, D, { k: D.k, noNotes: !!C.split || !!C.below || !!C.bare, keyed: !!C.keyed, keyedOut: C.keyedOut, plan: C.bare ? { ref: isB(C) ? sheetNo(C, 'TYPICAL GIRDER SECTION') : '' } : null }); if (C.bare) return null;   // SBTYP: the plan set's section, as wide as the sheet (the weld symbols on the typical girder section, the notes and tables on the set's first sheet)
      // SBTXT: paper B, the notes on the next sheet
    const lt = D.layer('ANNO-TEXT', 7), sec = G.girders.map(g => g.segs[0]), tTop = Math.max(...sec.map(s => s.topT)), j = Math.min(1, G.nb - 1), s = sec[j], x = G.ys[j] * 12;
    const yt = -(tTop - s.topT), w = fwSize(C.P, s);
    /* SBXS: the two weld symbols in the bays either side of the girder (top: to the right, leader down from the top flange; bottom: to
       the left, leader up from the bottom flange), so they cannot overlap each other, inside the web depth and clear of the girder
       labels; the note under the reference line where the bay is too narrow for it at the end (was: both to the right, leaders up, the
       top one into the deck, the notes across the next girder) */
    const yTj = yt - s.topT, yBj = yTj - s.D, yLo = Math.min(...sec.map(q => -(tTop - q.topT) - q.topT - q.D - q.botT)) - 2.9 * h;   // the lowest point: clear of the girder spacing texts
    const nT = 'FLANGE-TO-WEB, TOP', nB = 'FLANGE-TO-WEB, BOT.', tl = n => n.length * 0.68 * 0.7 * h;
    const room = d => { const i = j + d; if (i < 0 || i >= G.nb) return Infinity; const q = sec[i]; return Math.abs(G.ys[i] * 12 - x) - Math.max(q.topB, q.botB) / 2 - s.tw / 2 - 0.6 * h; };
    const wT = 8.4 * h + tl(nT) > room(1), wB = 3.4 * h + weldL(D, dIn(w), -1) + tl(nB) > room(-1);
    const rT = -Math.max(1.0 * h, Math.min(3 * h, yTj - yLo - (wT ? 2.5 : 1.3) * h)), rB = Math.max(1.0 * h, Math.min(3 * h, s.D - 1.0 * h));
    const rlS = !!rlA(s);   // ROLL (2026-11-23): the section drawn is a rolled shape: no flange-to-web weld symbols
    /* MDSTY (2026-12-10, engineer: on a 18-girder bridge "FLANGE-TO-WEB, TOP" was written over the girder label G3): paper D, where a bay is too
       narrow for a note at the end of its reference line (wT, wB: it wrapped under the line, where it can fall on a girder label), the notes are
       placed as on paper B (the nearest clear place, with a leader); paper D with room for both notes as before */
    const srch = C.split || wT || wB;
    /* CAD-5 (2026-12-13): paper B, where the bay beside the girder is narrower than the weld symbol (leader 3 h, line 5 h; 0.125 in text): the
       symbol compact, leader and line in 3/4 of the bay less the web (the leader a quarter), ending short of the next web; the weld size then
       at the start of its note (both notes then placed by the search below) */
    const bay = d => { const i = j + d; return i < 0 || i >= G.nb ? Infinity : Math.abs(G.ys[i] * 12 - x) - s.tw / 2 - sec[i].tw / 2; };
    const cmpOf = d => D.pB && 8.4 * h > bay(d) ? { lead: 0.25 * 0.75 * bay(d), L: 0.75 * 0.75 * bay(d) } : null, cT = cmpOf(1), cB = cmpOf(-1);
    const nT1 = cT ? `${dIn(w)} ${nT}` : nT, nB1 = cB ? `${dIn(w)} ${nB}` : nB;
    if (!rlS) { weld(D, lt, x + s.tw / 2, yTj, dIn(w), true, 'fillet', srch ? '' : nT, 1, { rise: rT, wrap: wT, cmp: cT }); weld(D, lt, x - s.tw / 2, yBj, dIn(w), true, 'fillet', srch ? '' : nB, -1, { rise: rB, wrap: wB, cmp: cB }); }
    /* SBTXT (paper B, where the section is drawn at a smaller scale): each weld note where it is clear, first its place on paper D, else
       the nearest clear place in rows 1.2 h apart, with a leader from the end of the reference line */
    if (srch && !rlS) { const F = DW().fit, S = F.scene(D, i0), pad = 0.08 * h, nh = 0.7 * h;
      [[x + s.tw / 2, yTj, rT, 1, nT1, wT, cT], [x - s.tw / 2, yBj, rB, -1, nB1, wB, cB]].forEach(([wx, wy, rise, dir, note, wrap, cm]) => {
        const rx = wx + dir * (cm ? cm.lead : 3 * h), ry = wy + rise, x1 = rx + dir * (cm ? cm.L : weldL(D, dIn(w), dir)), j = dir > 0 ? 0 : 2, at = (xx, yy) => ({ xx, yy, B: F.txBox(note, xx, yy, nh, j) });
        let pick = null; const first = wrap ? at(rx, ry - 2.4 * h) : at(x1 + dir * 0.4 * h, ry - 0.35 * h);
        if (F.clearOf(S, [first.B], [], [], pad)) pick = { ...first, sg: [] };
        for (let m = 0; m <= 16 && !pick; m++) for (const sm of m ? [-1, 1] : [1]) { if (pick) break; for (let d = 0; d <= 60; d++) { const c = at(x1 + dir * (0.4 + 0.5 * d) * h, ry - 0.35 * h + sm * m * 1.2 * h), ex = dir > 0 ? c.B[0] - 0.1 * h : c.B[2] + 0.1 * h, sg = m || d ? [[[x1, ry], [ex, c.yy + 0.3 * h]]] : [];
          if (F.clearOf(S, [c.B], sg, [], pad)) { pick = { ...c, sg }; break; } } }
        if (!pick) pick = { ...first, sg: [] };
        pick.sg.forEach(q => D.line(lt, q[0][0], q[0][1], q[1][0], q[1][1])); D.text(lt, pick.xx, pick.yy, nh, note, j); F.sceneAdd(S, [pick.B], pick.sg); });
      if (C.split) return null; }
    const b = D.bbox(i0), Q = quantities(G, C.RS), T = DW().table, tb = D.layer('TABL', 7);
    /* CAD-3 (the engineer, 2026-12-12: the full bridge cross-section nearly the full width of the page): paper D, the general notes and
       the quantity tables under the cross-section (notes at the left, the tables to their right), so the sheet's scale is the largest
       of the list at which the cross-section's width fits (before: the tables beside it, the notes under it) */
    let tx = b[2] + 8 * h, ty = b[3];
    if (C.below) { const t0 = D.E.slice(i0).find(e => e.t === 'TEXT' && /^SECTION AT /.test(e.s)), xN = t0 ? t0.pts[0][0] : b[0], yN = b[1] - 3 * h, iN = D.mark();
      DW().notes(D, D.layer('ANNO-TEXT', 7), xN, yN, 'GENERAL NOTES', DW().secNotes(G), 90); tx = D.bbox(iN)[2] + 8 * h; ty = yN; }
    const T1 = T(D, tb, tx, ty, ['ITEM', 'QUANTITY', 'UNIT'], Q.rows, 'ESTIMATED QUANTITIES (WHOLE BRIDGE)');
    T(D, tb, tx, T1.y - 2 * h, ['WELD', 'SIZE', 'LINES', 'LENGTH (FT)', 'WELD METAL (LB)'], Q.welds.map(q => [q.k, dIn(q.w), String(q.lines), f0(q.Lft), f0(q.wt)]).concat([['TOTAL', '', '', f0(Q.welds.reduce((a, q) => a + q.Lft, 0)), f0(Q.welds.reduce((a, q) => a + q.wt, 0))]]),
      `WELD QUANTITIES (WHOLE BRIDGE): FILLET WELD METAL = w^2/2 x LENGTH x 490 PCF; LENGTH = LINES x WELDED LENGTH${Q.welds.some(q => /CJP/.test(q.k)) ? '; CJP GROOVE (SINGLE BEVEL 45 DEG, NO ROOT OPENING OR REINFORCEMENT): t^2/2 x LENGTH x 490 PCF, SIZE t = THE PLATE THICKNESS' : ''}`);
    return Q;
  }

  /* ---------- field splice (dxfSplice) ---------- */
  function splice(D, C) {
    const iS = D.mark(), R = C.R, h = D.h, ly = { g: D.layer('GRDR', 5), p: D.layer('GRDR-PLAT', 4), bo: D.layer('BOLT', 2), hd: D.layer('HIDN', 8), t: D.layer('ANNO-TEXT', 7), c: D.layer('CNTR', 8), d: D.layer('DIMS', 7) }, hid = D.ltype('HIDDEN'), cl = D.ltype('CENTER');
    const F = R.fl, W = R.web, gap = R.gap, Dm = R.D, SL = R.secL, SR = R.secR, rb = (R.bolt.dh || 1) / 2, note = (x, y, s) => D.text(ly.t, x, y, h * 0.8, s);
    const I16 = v => `${X_().frac(v)}"`;   // SPLDET: plate sizes to 1/16 in (dIn rounds to 1/8: a 7/16 in plate read 1/2 in)
    if (/^det/.test(C.part || '')) { const i = D.mark(); for (const f of [1, 1.5, 2, 3, 4]) { D.E.length = i; splDet(D, C, ly, h, 0, 0, 14.75 * D.k, f); const b = D.bbox(i); if ((b[2] - b[0]) / D.k <= 14.75 && (b[3] - b[1]) / D.k <= 7.5) break; } return; }   // SPLDET: paper B, the details on a sheet of their own, at the largest of 1, 2/3, 1/2, 1/3, 1/4 of paper D's scales that fits
    const half = Math.max(F.top.Lpl, F.bot.Lpl, gap + 2 * (W.ew + (W.ncw - 1) * W.sh + W.ewp)) / 2 + 8, tT = Math.max(SL.topT, SR.topT), tB = Math.max(SL.botT, SR.botT);
    /* SBELB (2026-12-04): paper B, where the splice does not fit at 1" = 2'-0" or larger (at 1/4" = 1'-0" the bolt spacing dimensions ran
       into one another): C.part 'pl' the two flange plans alone, 'el' the elevation alone, each on a sheet of its own; no part (and paper D) as before */
    // MDSTY phase 5 (2026-12-10): the title, its scale and the note under the splice drawing, centered on the splice (before: above it, at x = -half)
    const ttl = () => { const yT = DW().vtitle(D, ly.t, 0, D.bbox(iS)[1], `FIELD SPLICE ${C.name}`);
      const nt = `DESIGNED ON THE FIELD SPLICES TAB (${ED} 6.13.6.1); ${C.lines}. FLANGE PLATES AND BOLTS AS SHOWN; FILL PLATES PER 6.13.6.1.5.`, bb = D.bbox(iS);
      (D.pB ? wrapLines(nt, D.th(0.8 * h), Math.max(bb[2] - bb[0], 9 * D.k)) : [nt]).forEach((q, i) => D.text(ly.t, 0, yT - 0.82 * 0.8 * h - i * 1.3 * D.th(0.8 * h), h * 0.8, q, 1)); };   // CAD-5: paper B, wrapped to the drawing's width (at least 9 in)
    let yP = 0;
    ['top', 'bot'].forEach(key => { if (C.part === 'el') return; const f = F[key], bw = Math.max(f.bL, f.bR), cy = yP - bw / 2 - 5 * h;
      D.rect(ly.g, -half, cy - f.bL / 2, -gap / 2, cy + f.bL / 2); D.rect(ly.g, gap / 2, cy - f.bR / 2, half, cy + f.bR / 2); D.rect(ly.p, -f.Lpl / 2, cy - f.bo / 2, f.Lpl / 2, cy + f.bo / 2);
      if (f.inner) [1, -1].forEach(sg => D.rect(ly.hd, -f.Lpl / 2, cy + sg * Math.min(f.yiO, f.yiI), f.Lpl / 2, cy + sg * Math.max(f.yiO, f.yiI), hid));
      const bx = []; for (const sd of [-1, 1]) for (let r = 0; r < f.nr; r++) bx.push(sd * (gap / 2 + f.ef + r * f.s)); const by = []; for (let q = 0; q < f.nl; q++) by.push(f.g0 + q * f.g, -(f.g0 + q * f.g));
      bx.forEach(x => by.forEach(y => D.circle(ly.bo, x, cy + y, rb)));
      D.line(ly.c, -half - 2 * h, cy, half + 2 * h, cy, cl); D.line(ly.c, 0, cy - bw / 2 - 2 * h, 0, cy + bw / 2 + 2 * h, cl);
      D.chainH(ly.d, bx, cy + bw / 2 + 2 * h, cy + f.bo / 2); D.text(ly.t, 0, cy - bw / 2 - 1.6 * h, h * 0.7, `${dFI(gap)} GAP`, 1); D.dimH(ly.d, -f.Lpl / 2, f.Lpl / 2, cy + bw / 2 + 5 * h, cy + f.bo / 2, 'SPLICE PL. <>');
      D.chainV(ly.d, by.map(v => cy + v), half + 3 * h, f.Lpl / 2); D.dimV(ly.d, cy - f.bo / 2, cy + f.bo / 2, half + 6 * h, f.Lpl / 2, 'PL. <>');
      D.text(ly.t, -half, cy + bw / 2 + 6.8 * h, h, `${key === 'top' ? 'TOP' : 'BOTTOM'} FLANGE SPLICE - PLAN`);
      note(half + 9 * h, cy + 0.6 * h, `${bx.length * by.length} - ${dIn(2 * rb - 0.0625)} DIA. H.S. BOLTS`); note(half + 9 * h, cy - 3.9 * h, `END DIST. ${dFI(f.Lpl / 2 - (gap / 2 + f.ef + (f.nr - 1) * f.s))}, EDGE DIST. ${dFI(f.bo / 2 - (f.g0 + (f.nl - 1) * f.g))} (TYP.)`);
      note(half + 9 * h, cy - 0.9 * h, `OUTER PL. ${I16(f.bo)} x ${I16(f.to)} x ${dFI(f.Lpl)}`); if (f.inner) note(half + 9 * h, cy - 2.4 * h, `INNER PLS. 2 - ${I16(Math.abs(f.yiO - f.yiI))} x ${I16(f.ti)} x ${dFI(f.Lpl)}`);
      yP = cy - bw / 2 - 5 * h; });
    if (C.part === 'pl') return ttl();
    const yE = yP - (Dm + tT + F.top.to + 8 * h);
    ['L', 'R'].forEach(sd => { const s = sd === 'L' ? SL : SR, x0 = sd === 'L' ? -half : gap / 2, x1 = sd === 'L' ? -gap / 2 : half;
      D.rect(ly.g, x0, yE + Dm, x1, yE + Dm + s.topT); D.line(ly.g, x0, yE, x1, yE); D.line(ly.g, x0, yE + Dm, x1, yE + Dm); D.line(ly.g, sd === 'L' ? x1 : x0, yE, sd === 'L' ? x1 : x0, yE + Dm); D.rect(ly.g, x0, yE - s.botT, x1, yE); });
    D.rect(ly.p, -F.top.Lpl / 2, yE + Dm + tT, F.top.Lpl / 2, yE + Dm + tT + F.top.to); if (F.top.inner) D.rect(ly.p, -F.top.Lpl / 2, yE + Dm - F.top.ti, F.top.Lpl / 2, yE + Dm);
    D.rect(ly.p, -F.bot.Lpl / 2, yE - tB - F.bot.to, F.bot.Lpl / 2, yE - tB); if (F.bot.inner) D.rect(ly.p, -F.bot.Lpl / 2, yE, F.bot.Lpl / 2, yE + F.bot.ti);
    [['top', SL.topT, SR.topT], ['bot', SL.botT, SR.botT]].forEach(([key, tl, tr]) => { const f = F[key], tf = Math.abs(tl - tr); if (!(tf > 1e-6) || !f.fillSide) return;
      const tThin = Math.min(tl, tr), tMax = Math.max(tl, tr), xa = f.fillSide === 'L' ? -f.Lpl / 2 : gap / 2, xb = f.fillSide === 'L' ? -gap / 2 : f.Lpl / 2, ya = key === 'top' ? yE + Dm + tThin : yE - tMax, yb = key === 'top' ? yE + Dm + tMax : yE - tThin;
      D.rect(ly.p, xa, ya, xb, yb); D.text(ly.t, -half - 2 * h, (ya + yb) / 2 - h * 0.4, h * 0.8, `${key === 'top' ? 'TOP' : 'BOT.'} FILL PL. ${I16(Math.min(f.bo, f.fillSide === 'L' ? f.bL : f.bR))} x ${I16(tf)} x ${dFI(Math.abs(xb - xa))}`, 2); });
    const wpL = gap + 2 * (W.ew + (W.ncw - 1) * W.sh + W.ewp), yWc = yE + Dm / 2; D.rect(ly.p, -wpL / 2, yWc - W.hw / 2, wpL / 2, yWc + W.hw / 2);
    const wx = [...new Set(W.bolts.flatMap(b => [-1, 1].map(sd => +(sd * (gap / 2 + W.xbar) + b.dx).toFixed(4))))], wy = [...new Set(W.bolts.map(b => +(yWc + b.dy).toFixed(4)))];
    W.bolts.forEach(b => [-1, 1].forEach(sd => D.circle(ly.bo, sd * (gap / 2 + W.xbar) + b.dx, yWc + b.dy, rb)));
    D.line(ly.c, 0, yE - tB - F.bot.to - 3 * h, 0, yE + Dm + tT + F.top.to + 3 * h, cl);
    DW().cutMark(D, ly.d, [0, yE + Dm + tT + F.top.to + 3 * h], [0, yE - tB - F.bot.to - 1.2 * h], [-1, 0], `spl:${C.name}`);   // CAD-2: the cut of the section at the splice, looking at the left girder end
    D.chainV(ly.d, wy, wpL / 2 + 3 * h, wpL / 2); D.dimV(ly.d, yWc - W.hw / 2, yWc + W.hw / 2, wpL / 2 + 6 * h, wpL / 2, 'WEB PL. <>');
    D.chainH(ly.d, wx, yE - tB - F.bot.to - 3 * h, yWc - W.hw / 2); D.dimH(ly.d, -wpL / 2, wpL / 2, yE - tB - F.bot.to - 6 * h, yWc - W.hw / 2, 'WEB PL. <>');
    D.dimV(ly.d, yE, yE + Dm, -half - 3 * h, -half, 'D = <>');
    D.text(ly.t, -half, yE + Dm + tT + F.top.to + 5 * h, h, 'ELEVATION');
    note(half + 3 * h, yWc + 0.8 * h, `WEB PLS. 2 - ${I16(W.hw)} x ${I16(W.twp)} x ${dFI(wpL)}`); note(half + 3 * h, yWc - 0.8 * h, `${2 * W.bolts.length} - ${dIn(2 * rb - 0.0625)} DIA. H.S. BOLTS`);
    ttl();
    if (!C.part && !C.B) { const b = D.bbox(iS); splDet(D, C, ly, h, b[2] + 12 * h, b[3], 31.75 * D.k - (b[2] - b[0]) - 12 * h); }   // SPLDET: paper D, beside the splice
  }

  /* SPLDET (2026-12-12): field splice details, to scale, drawn with detKit (each view in its own fill scope, laid out in rows from x0):
     A. SECTION A-A at the splice, looking at the left girder end (1 1/2" = 1'-0", not finer than the sheet): web, flanges, the outer
        flange plates, the inner flange plates (when the design has them), the web plates on both faces, a fill plate where the left
        flange is the thinner one (the design's fillSide), and every bolt of the section side-on (heavy hex head, nut, hardened washers);
     B. BOTTOM FLANGE SPLICE BOLT (6" = 1'-0"): one bolt through the outer plate, fill, flange and inner plate, the grip and the plies.
     Bolt hardware to the heavy hex proportions of ASTM F3125 / A563 / F436 (as the diaphragm details); holes the design's (standard,
     AASHTO LRFD Table 6.13.2.4.2-1). Bolt grade from the design's F_ub (120 ksi A325, 150 ksi A490); surface class from K_s. */
  function splDet(D, C, ly, h, x0, yTop, Wmax, f) {   // f (paper B): the views' scales divided by f

    const R = C.R, F = R.fl, W = R.web, S = R.secL, SR = R.secR, Dm = R.D, db = R.bolt.d, hole = R.bolt.dh, K = detKit(D, ly, h, true), { I16, dH, put, ldr, brk, boltS } = K;
    const mOf = v => { const vk = Math.min(v * (f || 1), D.k); return { m: D.k / vk, vk }; }, gr = R.Fub > 130 ? 'A490' : 'A325', cls = R.Ks > 0.4 ? 'B' : 'A', t = F.top, b = F.bot, tw = S.tw;
    const fillT = key => { const f = F[key], a = key === 'top' ? S.topT : S.botT, c = key === 'top' ? SR.topT : SR.botT; return f.fillSide === 'L' && Math.abs(a - c) > 1e-6 ? Math.abs(a - c) : 0; };
    const fT = fillT('top'), fB = fillT('bot'), yTo0 = Dm + S.topT + fT, yTo1 = yTo0 + t.to, yBo0 = -S.botT - fB, yBo1 = yBo0 - b.to;
    const inn = f => [1, -1].map(sg => [sg > 0 ? Math.min(f.yiO, f.yiI) : -Math.max(f.yiO, f.yiI), sg > 0 ? Math.max(f.yiO, f.yiI) : -Math.min(f.yiO, f.yiI)]);
    const gx = f => { const a = []; for (let q = 0; q < f.nl; q++) a.push(f.g0 + q * f.g, -(f.g0 + q * f.g)); return a.sort((p, q) => p - q); };
    const pls = f => f.inner ? 'AN OUTER PLATE AND TWO INNER PLATES (BOLTS IN DOUBLE SHEAR)' : 'AN OUTER PLATE (BOLTS IN SINGLE SHEAR)';
    const bN = `${I16(db)} DIA. H.S. BOLTS, ${I16(hole)} DIA. HOLES`, gT = t.to + fT + S.topT + (t.inner ? t.ti : 0), gB = b.to + fB + S.botT + (b.inner ? b.ti : 0);
    // ---- A. section A-A ---- (CAD-5: paper B, C.part 'detA' / 'detB': the one view on a sheet of its own)
    if (C.part !== 'detB') { const { m, vk } = mOf(8), i0 = D.mark(); DW().fills.scope(D, () => { const M = v => v * m, yWc = Dm / 2, xN = M(Math.max(S.topB, S.botB, t.bo, b.bo) / 2) + 4 * h;
      D.rect(ly.g, M(-tw / 2), 0, M(tw / 2), M(Dm)); D.rect(ly.g, M(-S.topB / 2), M(Dm), M(S.topB / 2), M(Dm + S.topT)); D.rect(ly.g, M(-S.botB / 2), M(-S.botT), M(S.botB / 2), 0);
      if (fT) D.rect(ly.p, M(-Math.min(t.bo, S.topB) / 2), M(Dm + S.topT), M(Math.min(t.bo, S.topB) / 2), M(yTo0));
      if (fB) D.rect(ly.p, M(-Math.min(b.bo, S.botB) / 2), M(yBo0), M(Math.min(b.bo, S.botB) / 2), M(-S.botT));
      D.rect(ly.p, M(-t.bo / 2), M(yTo0), M(t.bo / 2), M(yTo1)); D.rect(ly.p, M(-b.bo / 2), M(yBo1), M(b.bo / 2), M(yBo0));
      if (t.inner) inn(t).forEach(([xa, xb]) => D.rect(ly.p, M(xa), M(Dm - t.ti), M(xb), M(Dm)));
      if (b.inner) inn(b).forEach(([xa, xb]) => D.rect(ly.p, M(xa), 0, M(xb), M(b.ti)));
      [1, -1].forEach(sg => D.rect(ly.p, M(sg > 0 ? tw / 2 : -tw / 2 - W.twp), M(yWc - W.hw / 2), M(sg > 0 ? tw / 2 + W.twp : -tw / 2), M(yWc + W.hw / 2)));
      gx(t).forEach(x => boltS([M(x), M(yTo1)], [0, -1], 0, gT, m, db)); gx(b).forEach(x => boltS([M(x), M(yBo1)], [0, 1], 0, gB, m, db));
      const wy = [...new Set(W.bolts.map(q => +q.dy.toFixed(4)))]; wy.forEach(dy => boltS([M(-tw / 2 - W.twp), M(yWc + dy)], [1, 0], 0, 2 * W.twp + tw, m, db));
      D.line(ly.c, 0, M(yBo1) - 1.5 * h, 0, M(yTo1) + 1.5 * h, D.ltype('CENTER'));   // short of the gage dimensions
      const dch = (xs, y, yr) => xs.slice(1).forEach((x, i) => dH(ly.d, M(xs[i]), M(x), y, yr, I16(x - xs[i])));
      dch(gx(t), M(yTo1) + 4.5 * h, M(yTo1)); dH(ly.d, M(-t.bo / 2), M(t.bo / 2), M(yTo1) + 7.5 * h, M(yTo1), `OUTER PL. ${I16(t.bo)}`);
      dch(gx(b), M(yBo1) - 4.5 * h, M(yBo1)); dH(ly.d, M(-b.bo / 2), M(b.bo / 2), M(yBo1) - 7.5 * h, M(yBo1), `OUTER PL. ${I16(b.bo)}`);
      const L = (tip, y, s) => ldr(tip, [xN, y], s);
      L([M(t.bo / 2 - 1), M(yTo1 - t.to / 2)], M(yTo1) + 1.5 * h, `OUTER PL. ${I16(t.bo)} x ${I16(t.to)}`);
      if (fT) L([M(Math.min(t.bo, S.topB) / 2 - 1.5), M(yTo0 - fT / 2)], M(yTo1) - 0.5 * h, `FILL PL. ${I16(fT)}`);
      if (t.inner) L([M(Math.max(t.yiO, t.yiI) - 1), M(Dm - t.ti / 2)], M(Dm) - 3 * h, `INNER PLS. 2 - ${I16(t.bi)} x ${I16(t.ti)}`);
      L([M(tw / 2 + W.twp), M(yWc + W.hw / 2 - 3)], M(yWc + W.hw / 2) - 6 * h, `WEB PLS. 2 - ${I16(W.hw)} x ${I16(W.twp)}`);
      L([M(tw / 2), M(yWc + W.hw / 2 + 0.6)], M(yWc + W.hw / 2) + 1.5 * h, `WEB ${I16(tw)}`);
      if (b.inner) L([M(Math.max(b.yiO, b.yiI) - 1), M(b.ti / 2)], M(0) + 3 * h, `INNER PLS. 2 - ${I16(b.bi)} x ${I16(b.ti)}`);
      if (fB) L([M(Math.min(b.bo, S.botB) / 2 - 1.5), M(yBo0 + fB / 2)], M(yBo1) + 0.5 * h, `FILL PL. ${I16(fB)}`);
      L([M(b.bo / 2 - 1), M(yBo1 + b.to / 2)], M(yBo1) - 1.5 * h, `OUTER PL. ${I16(b.bo)} x ${I16(b.to)}`);
      const wb = wy.length ? Math.max(...wy) : 0; ldr([M(-tw / 2 - W.twp) - (5 / 32 + 0.625 * db) * m, M(yWc + wb)], [M(-Math.max(S.topB, S.botB) / 2) - 3 * h, M(yWc + wb) - 4 * h], `${bN} (TYP.)`, 2);
      put(i0, vk, { t: 'SECTION', bub: `spl:${C.name}` }, [`AT THE SPLICE, LOOKING AT THE LEFT GIRDER END. ${t.inner === b.inner ? `FLANGE SPLICES: ${pls(t)}` : `TOP FLANGE SPLICE: ${pls(t)}; BOTTOM FLANGE SPLICE: ${pls(b)}`}; WEB SPLICE: A PLATE ON EACH FACE (BOLTS IN DOUBLE SHEAR).${fT || fB ? ' FILL PLATE ON THE THINNER FLANGE (AASHTO LRFD 6.13.6.1.5).' : ''}`,
        `BOLTS ASTM F3125 GR. ${gr} WITH ASTM A563 HEAVY HEX NUTS AND ONE ASTM F436 HARDENED WASHER UNDER THE TURNED ELEMENT (BOTH SHOWN); SLIP-CRITICAL, CLASS ${cls} FAYING SURFACES (FIELD SPLICES TAB).`]); }); }
    // ---- B. bottom flange splice bolt ----
    if (C.part !== 'detA') { const { m, vk } = mOf(2), i0 = D.mark(); DW().fills.scope(D, () => { const M = v => v * m, xa = -3, xb = 3, xi = b.inner ? xb : xa;
      D.rect(ly.g, M(xa), M(-S.botT), M(xb), 0); if (fB) D.rect(ly.p, M(xa), M(yBo0), M(xb), M(-S.botT)); D.rect(ly.p, M(xa), M(yBo1), M(xb), M(yBo0)); if (b.inner) D.rect(ly.p, M(xa), 0, M(xb), M(b.ti));
      brk(M(xa), M(yBo1 - 0.3), M(xa), M(b.inner ? b.ti + 0.3 : 0.3)); brk(M(xb), M(yBo1 - 0.3), M(xb), M(b.inner ? b.ti + 0.3 : 0.3));
      [-1, 1].forEach(sg => D.line(ly.bo, M(sg * hole / 2), M(yBo1), M(sg * hole / 2), M(b.inner ? b.ti : 0)));
      boltS([0, M(yBo1)], [0, 1], 0, gB, m, db);
      const xL = M(xa) - 3 * h, L = (y, yt, s) => ldr([M(xa + 0.6), M(yt)], [xL - 2 * h, y], s, 2);
      if (b.inner) L(M(b.ti) + 2.5 * h, b.ti / 2, `INNER PL. ${I16(b.ti)}`); L(M(-S.botT / 2) + 1 * h, -S.botT / 2, `FLANGE ${I16(S.botT)}`);
      if (fB) L(M(yBo0 + fB / 2) - 0.5 * h, yBo0 + fB / 2, `FILL PL. ${I16(fB)}`); L(M(yBo1) - 2.5 * h, yBo1 + b.to / 2, `OUTER PL. ${I16(b.to)}`);
      K.dV(ly.d, M(yBo1), M(yBo1 + gB), M(xb) + 4 * h, M(xb), `GRIP ${I16(gB)}`);
      ldr([M(hole / 2), M(-S.botT / 2)], [M(xb) + 2 * h, M(yBo1 + gB) + 4 * h], `${I16(hole)} DIA. HOLE`);
      put(i0, vk, 'BOTTOM FLANGE SPLICE BOLT', [`${bN}. GRIP = ${b.inner ? 'INNER PL. + ' : ''}FLANGE${fB ? ' + FILL' : ''} + OUTER PL. = ${I16(gB)}; BOLT LENGTH TO SUIT THE GRIP. TOP FLANGE ALIKE (GRIP ${I16(gT)}).`]); }); }
    K.layout(yTop, Wmax, x0);
  }

  /* ---------- analysis diagrams (dxfPlot, dxfLab, dxfDiag) ---------- */
  function plot(D, l, y0, xs, series, title, unit, marks, nar) {   // nar (SBSET): a narrow plot of the design sheets, its title in lines of the plot's length
    const h = D.h, X = x => x * 12, mx = Math.max(1e-6, ...series.flatMap(s => s.ys.map(Math.abs))), vs = 1.1 * D.k / mx, x0 = X(xs[0]), x1 = X(xs[xs.length - 1]), ax = D.layer('DIAG-AXIS', 7);
    D.line(ax, x0, y0, x1, y0); (marks || []).forEach(x => D.line(ax, X(x), y0 - 1.2 * D.k, X(x), y0 + 1.2 * D.k, D.ltype('CENTER')));
    series.forEach(s => D.pline(s.l || l, xs.map((x, i) => [X(x), y0 + s.ys[i] * vs]), false, s.lt ? D.ltype(s.lt) : undefined));
    const tt = `${title} (${unit}; VERTICAL 1 IN. = ${f0(mx / 1.1)} ${unit} AT PLOT SCALE)`, TL = D.pB || nar ? wrapLines(tt, D.th(h), Math.max(x1 - x0, 9 * D.k)) : [tt];   // CAD-5: paper B, the title wrapped to the plot's length (at least 9 in), upwards
    TL.forEach((q, i) => D.text(D.layer('ANNO-TEXT', 7), x0, y0 + 1.25 * D.k + 0.5 * h + (TL.length - 1 - i) * 1.4 * h, h, q));
    return { vs, mx, tR: x0 + Math.max(...TL.map(q => DW().fit.txW(q, h))), nL: TL.length };   // tR (CAD-4): the title's right end; nL its lines
  }
  const lab = (D, l, xs, ys, y0, vs, idx, fmt) => { const h = D.h; idx.forEach(i => { const v = ys[i]; if (!(Math.abs(v) > 1e-6)) return; D.text(l, xs[i] * 12, y0 + v * vs + (v >= 0 ? 0.3 : -1.1) * h, h * 0.6, fmt(v), 1); }); };
  function diag(D, C) {
    const A = C.A, E = env(A, C.P), h = D.h, k = D.k, gap = 3.4 * k, xs = A.x, sup = A.sup, near = x => xs.reduce((b, q, i) => Math.abs(q - x) < Math.abs(xs[b] - x) ? i : b, 0);
    const L = { dc: D.layer('DIAG-DC', 7), dw: D.layer('DIAG-DW', 3), ll: D.layer('DIAG-LL', 4), st: D.layer('DIAG-STR', 1), t: D.layer('ANNO-TEXT', 7) };
    // CAD-4: paper D (0.125 in text), the key one line over the title where they would meet (tR the title's right end)
    const key = (yy, s, tR, nL) => { const xk = xs[xs.length - 1] * 12, up = D.th && tR != null && tR + h > xk - DW().fit.txW(s, 0.7 * h) ? 1.6 * h + ((nL || 1) - 1) * 1.4 * h : 0; D.text(L.t, xk, yy + 1.25 * k + 0.5 * h + up, h * 0.7, s, 2); }; let y = 0;   // CAD-5: over the title's top line ( nL lines)
    /* legend (SBSHT, 2026-12-29): a sample of each curve's line type and its name, right-aligned over the plot (before: the CAD layers' colors by name,
       unreadable on a black and white print); more rows, upwards, where one is wider than the plot, over the title where they would meet */
    const legend = (yy, it, tR, nL) => { const x0 = xs[0] * 12, xk = xs[xs.length - 1] * 12, hk = D.th ? D.th(0.7 * h) : 0.7 * h, sl = 1.3 * k, w = q => sl + 0.5 * h + DW().fit.txW(q.t, hk), gp = 1.6 * h, WM = Math.max(xk - x0, 9 * k), rows = [[]]; let cur = 0;
      it.forEach(q => { const a = w(q) + gp; if (cur > 0 && cur + a > WM) { rows.push([]); cur = 0; } rows[rows.length - 1].push(q); cur += a; });
      const rw = r => r.reduce((s, q) => s + w(q) + gp, -gp), up = rows.length > 1 || (tR != null && tR + h > xk - rw(rows[0])) ? 1.6 * h + ((nL || 1) - 1) * 1.4 * h : 0;
      rows.forEach((r, j) => { let x = Math.max(xk - rw(r), x0); const yk = yy + 1.25 * k + 0.5 * h + up + (rows.length - 1 - j) * 1.6 * h; r.forEach(q => { D.pline(q.l, [[x, yk + 0.35 * hk], [x + sl, yk + 0.35 * hk]], false, q.lt ? D.ltype(q.lt) : undefined); D.text(L.t, x + sl + 0.5 * h, yk, 0.7 * h, q.t); x += w(q) + gp; }); }); };
    // labels at the exact tenth points (interpolated, as the elevation sheets; were at the nearest analysis station, under the tenth points' names)
    const nar = !!C.nar, on = p => !C.part || C.part === p || (C.part === 'ms' && (p === 'm' || p === 'v')) || (C.part === 'df' && (p === 'd' || p === 'n'));   // SBSET: C.part 'm', 'v', 'd' one plot, 'n' the line types and notes
    // a narrow plot's labels: clear of the sloping curve (raised, or lowered under it, to the curve's height at the label's ends), one skipped where it would meet the one before
    const lab10 = (xa, ys, y0, vs, fmt) => { const clr = nar ? mkClr() : () => true; tenths(sup).forEach(t => { const v = at(xa, ys, t.x), sg = v >= 0 ? 1 : -1; if (!(Math.abs(v) > 1e-6 && clr(t.x * 12, fmt(v), h * 0.6))) return;
      const w = nar ? DW().fit.txW(fmt(v), D.th ? D.th(0.6 * h) : 0.6 * h) / 24 : 0, up = nar ? Math.max(0, ...[-w, w].map(d => sg * (at(xa, ys, Math.max(xa[0], Math.min(xa[xa.length - 1], t.x + d))) - v))) * vs : 0;
      D.text(L.t, t.x * 12, y0 + v * vs + sg * up + (v >= 0 ? 0.3 : -1.1) * h, h * 0.6, fmt(v), 1); }); };
    // a narrow plot's shear labels: beside the support line, inside the span, over (or under) the envelope's end
    const labV = (ys, y0, vs, vi, V) => { vi.forEach(i => { const v = ys[i], xe = V.x[i], left = i % 2 === 0; if (!(Math.abs(v) > 1e-6)) return; D.text(L.t, xe * 12 + (left ? -0.4 : 0.4) * h, y0 + v * vs + (v >= 0 ? 0.35 : -1.15) * h, h * 0.6, f0(v), left ? 2 : 0); }); };
    const PLn = A.pl ? ' + PL' : '';
    /* SBELB (2026-12-04): C.part (paper B, two sheets): 'ms' the moment and shear envelopes, 'df' the dead-load deflections and the notes */
    if (C.part !== 'df') {
    if (on('m')) { const pm = plot(D, L.dc, y, xs, [{ ys: E.MDC1, l: L.dc, lt: 'CENTER' }, { ys: E.MSD, l: L.dw, lt: 'PHANTOM' }, { ys: E.LLp, l: L.ll, lt: 'DASHED' }, { ys: E.LLn, l: L.ll, lt: 'DASHED' }, { ys: E.Mp, l: L.st }, { ys: E.Mn, l: L.st, lt: 'HIDDEN' }],
      nar ? `${C.name} MOMENT` : `${C.name} MOMENT ENVELOPES: DC1, DC2 + DW, LL+IM${A.pl ? ' + PL' : ''} (+/-), STRENGTH I (MAX/MIN)${E.G.own && (E.G.own.eta !== 1 || E.G.own.m !== 1) ? ` WITH ETA = ${E.G.own.eta.toFixed(3)}, M = ${E.G.own.m.toFixed(2)} (NOT ON PL)` : ''}`, 'KIP-FT', sup, nar);
    if (!nar) legend(y, [{ t: 'DC1', l: L.dc, lt: 'CENTER' }, { t: 'DC2 + DW', l: L.dw, lt: 'PHANTOM' }, { t: `LL+IM${PLn} (MAX., MIN.)`, l: L.ll, lt: 'DASHED' }, { t: 'STRENGTH I MAX.', l: L.st }, { t: 'STRENGTH I MIN.', l: L.st, lt: 'HIDDEN' }], pm.tR, pm.nL); lab10(xs, E.Mp, y, pm.vs, f0); lab(D, L.t, xs, E.Mn, y, pm.vs, sup.map(near), f0);
    }
    y -= gap; if (on('v')) { const V = E.V, vi = [];
    sup.forEach(s => { const i = near(s); if (i > 0) vi.push(2 * i); if (i < xs.length - 1) vi.push(2 * i + 1); });
    const ps = plot(D, L.dc, y, V.x, [{ ys: V.DC, l: L.dc, lt: 'CENTER' }, { ys: V.DW, l: L.dw, lt: 'PHANTOM' }, { ys: V.LLp, l: L.ll, lt: 'DASHED' }, { ys: V.LLn, l: L.ll, lt: 'DASHED' }, { ys: V.Sx, l: L.st }, { ys: V.Sn, l: L.st, lt: 'HIDDEN' }],
      nar ? `${C.name} SHEAR` : `${C.name} SHEAR ENVELOPES: DC1 + DC2, DW, LL+IM${PLn} (+/-), STRENGTH I (MAX/MIN)`, 'KIP', sup, nar);
    if (!nar) legend(y, [{ t: 'DC1 + DC2', l: L.dc, lt: 'CENTER' }, { t: 'DW', l: L.dw, lt: 'PHANTOM' }, { t: `LL+IM${PLn} (MAX., MIN.)`, l: L.ll, lt: 'DASHED' }, { t: 'STRENGTH I MAX.', l: L.st }, { t: 'STRENGTH I MIN.', l: L.st, lt: 'HIDDEN' }], ps.tR, ps.nL); if (nar) { labV(V.Sx, y, ps.vs, vi, V); labV(V.Sn, y, ps.vs, vi, V); } else { lab(D, L.t, V.x, V.Sx, y, ps.vs, vi, f0); lab(D, L.t, V.x, V.Sn, y, ps.vs, vi, f0); }
    }
    y -= gap; if (C.part === 'ms') return; }
    const c = A.camber, neg = a => a.map(v => -v);
    if (on('d')) { const pd = plot(D, L.dc, y, c.x, [{ ys: neg(c.steel), l: L.dc, lt: 'CENTER' }, { ys: neg(c.steel.map((v, i) => v + c.wet[i])), l: L.dw, lt: 'DASHED' }, { ys: neg(c.total), l: L.st }], nar ? `${C.name} DEAD LOAD DEFLECTION (DOWNWARD)` : `${C.name} DEAD LOAD DEFLECTION (DOWNWARD): STEEL, + DECK, TOTAL`, 'IN', sup, nar);
    if (!nar) legend(y, [{ t: 'STEEL', l: L.dc, lt: 'CENTER' }, { t: 'STEEL + DECK', l: L.dw, lt: 'DASHED' }, { t: 'TOTAL', l: L.st }], pd.tR, pd.nL); lab10(c.x, neg(c.total), y, pd.vs, v => f2(-v)); }
    if (!on('n')) return;
    const rd = v => +(+v).toFixed(4), n1 = `LIVE LOAD DEFLECTION: SEE CHECK SA3 ON THE ANALYSIS TAB. STRENGTH I = ${E.G.dc}(DC) + ${E.G.dw}(DW) + ${rd(E.G.ll)}(LL+IM)${A.pl ? ` + ${rd(E.G.ll / (+E.G.m > 0 ? +E.G.m : 1))}(PL)` : ''} (MIN. ${E.G.dcMin}, ${E.G.dwMin}; ${ED} TABLE 3.4.1-1, AS THE FLEXURE TAB)${+E.G.m > 1 ? `; ${rd(E.G.ll)} INCLUDES M = ${rd(+E.G.m)}, WHICH DOES NOT APPLY TO PL` : ''}. VERTICAL CENTER LINES = SUPPORTS.`,
      n2 = 'FLANGE STRESSES ALONG THE GIRDER ARE NOT PLOTTED: THEY ARE WORKED AT THE CHECK LOCATIONS ON THE FLEXURE AND RATING TABS.';
    if (nar) { const it = [['MOMENT', [['DC1', L.dc, 'CENTER'], ['DC2 + DW', L.dw, 'PHANTOM'], [`LL+IM${PLn} (MAX., MIN.)`, L.ll, 'DASHED'], ['STRENGTH I MAX.', L.st], ['STRENGTH I MIN.', L.st, 'HIDDEN']]],
        ['SHEAR', [['DC1 + DC2', L.dc, 'CENTER'], ['DW', L.dw, 'PHANTOM'], [`LL+IM${PLn} (MAX., MIN.)`, L.ll, 'DASHED'], ['STRENGTH I MAX.', L.st], ['STRENGTH I MIN.', L.st, 'HIDDEN']]], ['DEFLECTION', [['STEEL', L.dc, 'CENTER'], ['STEEL + DECK', L.dw, 'DASHED'], ['TOTAL', L.st]]]];
      it.forEach(([t, a], i) => { const yk = -i * 1.8 * h; let x = 1.5 * k; D.text(L.t, 0, yk, 0.8 * h, t); a.forEach(([n, l, lt]) => { D.pline(l, [[x, yk + 0.35 * h], [x + 1.3 * k, yk + 0.35 * h]], false, lt ? D.ltype(lt) : undefined); D.text(L.t, x + 1.4 * k, yk, 0.8 * h, n); x += 4.6 * k; }); });
      const own = E.G.own && (E.G.own.eta !== 1 || E.G.own.m !== 1) ? ` STRENGTH I WITH ETA = ${E.G.own.eta.toFixed(3)}, M = ${E.G.own.m.toFixed(2)} (NOT ON PL).` : '', y1 = -3 * 1.8 * h - 0.4 * h, n = wtext(D, L.t, 0, y1, h * 0.8, n1 + own, 26 * k, 1.3 * h); wtext(D, L.t, 0, y1 - n * 1.3 * h, h * 0.8, n2, 26 * k, 1.3 * h); return; }
    { const wn = isB(C) ? 12 * k : Math.max(12 * k, (xs[xs.length - 1] - xs[0]) * 12), n = wtext(D, L.t, 0, y - 1.6 * k, h * 0.8, n1, wn, 1.2 * h); wtext(D, L.t, 0, y - 1.6 * k - (n - 1) * 1.2 * h - 1.4 * h, h * 0.8, n2, wn, 1.2 * h); }   // SBSHT: paper D wrapped too (one text is cut at 250 characters)   // SBELB: paper B, in lines 12 in wide (14.4 in)
  }

  /* ---------- design summary (dxfSummary): the Report tab's summary of governing ratios ---------- */
  function summary(D, C) {
    const h = D.h, tb = D.layer('TABL', 7), l = D.layer('ANNO-TEXT', 7), q = summTab(C);
    D.text(l, 0, 3 * h, 1.6 * h, 'DESIGN SUMMARY');
    DW().table(D, tb, 0, 0, q.cols, q.rows, q.title);
  }
  /* the design summary's table { cols, rows, title } (SBELB, 2026-12-04: moved here unchanged from summary; paper B, its rows over more sheets where they do not fit one) */
  function summTab(C) {
    const G = C.G, rows = [], W = q => q.rf != null ? (isFinite(q.rf) ? -q.rf : Infinity) : (isFinite(q.r) ? q.r : Infinity);
    // SBLINE: each check group of a type at the line of the type where it governs (largest ratio, smallest RF; a tie to 1e-6: the first line)
    C.RS.pgs.forEach(pg => { const gs = G.girders.filter(g => g.pg === pg), by = new Map();
      gs.forEach(g => ((resOf(C, g) || {}).gov || []).forEach(q => { const k = `${q.mod}|${q.grp}`, b = by.get(k); if (!b) by.set(k, { q, g }); else if (W(q) > W(b.q) + 1e-6) by.set(k, { q, g }); }));
      [...by.values()].forEach(({ q, g }) => rows.push([labsOf(gs), g.label, str(q.mod).toUpperCase(), fitT(q.check, 100).toUpperCase(), fitT(q.loc, 60).toUpperCase(),
      q.rf != null ? `RF ${isFinite(q.rf) ? f2(q.rf) : '-'}` : isFinite(q.r) ? f2(q.r) : '-', q.rf != null ? (isFinite(q.rf) && q.rf >= 1 - 1e-9 ? 'OK' : 'RF < 1') : q.status === 'warn' ? 'WARNING' : isFinite(q.r) && q.r <= 1 + 1e-9 ? 'OK' : 'NG'])); });
    return { cols: ['GIRDERS', 'GOV. LINE', 'MODULE', 'CHECK', 'GOVERNING LOCATION', 'RATIO / RF', 'STATUS'], rows, title: `GOVERNING DEMAND / CAPACITY OF EACH CHECK GROUP, EVERY GIRDER CHECKED WITH ITS OWN LOADS (REPORT TAB SUMMARY; OK: RATIO 1.0 MAX., RF 1.0 MIN.; ${ED})` };
  }

  /* ---------- bearing reactions (dxfReac) ---------- */
  function reac(D, C) {
    const h = D.h, tb = D.layer('TABL', 7), l = D.layer('ANNO-TEXT', 7), q = reacTab(C);
    D.text(l, 0, 3 * h, 1.6 * h, 'BEARING REACTIONS');
    DW().table(D, tb, 0, 0, q.cols, q.rows, q.title);
  }
  /* the bearing reactions table { cols, rows, title } (SBELB, 2026-12-04: moved here unchanged from reac; paper B, over more sheets where it does not fit one) */
  function reacTab(C) {
    const G = C.G, rows = [], PL = G.girders.some(g => { const r = resOf(C, g); return !!(r && r.an && r.an.pl && r.an.pl.R); });   // SBLINE: the pedestrian load's own column, and in SERVICE (Table 3.4.1-1: PL with LL, 1.00 in Service I)
    G.girders.forEach(g => { const r = resOf(C, g), A = r && r.an; if (!A) return; const st = A.st, n = A.sup.length;
      A.sup.forEach((_, k) => { const lp = A.llR ? A.llR[k].max : 0, ln = A.llR ? A.llR[k].min : 0, p = st.DC1.R[k] + st.DC2.R[k] + st.DW.R[k], pl = A.pl && A.pl.R ? A.pl.R[k] : null, mx = p + lp + (pl ? pl.max : 0), mn = p + ln + (pl ? pl.min : 0);
        rows.push([g.label, supName(k, n), f2(st.DC1.R[k]), f2(st.DC2.R[k]), f2(st.DW.R[k]), f2(lp), f2(ln), ...(PL ? [f2(pl ? pl.max : 0)] : []), f2(mx), f2(mn) + (mn < 0 ? ' UPLIFT' : '')]); }); });
    return { cols: ['GIRDER', 'SUPPORT', 'DC1', 'DC2', 'DW', 'LL+IM MAX', 'LL+IM MIN', ...(PL ? ['PL'] : []), 'SERVICE MAX', 'SERVICE MIN'], rows,
      title: `UNFACTORED REACTIONS PER GIRDER (KIP; ANALYSIS TAB), WITH ITS OWN LOAD SHARES AND FACTORS. LL+IM INCLUDES THE DISTRIBUTION FACTOR AND DYNAMIC LOAD ALLOWANCE; ${PL ? 'PL: PEDESTRIAN LOAD, MAX., NO IMPACT; ' : ''}SERVICE = DC1 + DC2 + DW + LL+IM${PL ? ' + PL' : ''}.` };
  }

  /* ---------- jacking for bearing replacement (SBJACK, 2026-12-29; RIDOT BDM 2.4.2.3: the factored dead and live load reactions and the jacking
     locations on the drawings; AASHTO LRFD 10th Ed. 2.5.2.3) ----------
     The jack under the girder: the girder's end at each stiffener type used with the bearing, the jacking stiffener and the jack, and the section at
     the jack; or the jacks under the end diaphragm between G1 and G2. The table: every line's factored reactions at the jacks (engine/jacking.js
     lineLoads, each line's own analysis). C.ty: one stiffener type; C.part 'v': the views alone. Nothing is drawn for a project without a jacking method. */
  const jackOn = C => { const J = window.SBDJacking, c = J ? J.cfg(C.P) : null; return c && c.m !== 'none' ? c : null; };
  function jackTab(C) {
    const J = window.SBDJacking, c = jackOn(C), F = J.factors(C.P, c), rows = [], n0 = C.G.nb;
    C.G.girders.forEach(g => { const r = resOf(C, g), A = r && r.an; if (!A || !A.llR) return; J.lineLoads(C.P, A, g.i === 0 || g.i === n0 - 1, c, F).forEach(v => rows.push([g.label, v.name.toUpperCase(), ...(c.m === 'dia' ? [v.h === 1 ? '1' : '2'] : []), f1(v.RD), f1(v.RL), f1(v.Rj)])); });
    return { cols: ['GIRDER', 'SUPPORT', ...(c.m === 'dia' ? ['JACKS'] : []), 'DEAD LOAD', 'LIVE LOAD', 'TOTAL Rj'], rows,
      title: `FACTORED JACKING REACTIONS (KIP)${c.m === 'dia' ? ' AT EACH JACK' : ' AT THE JACK'}, ${F.own ? `STRENGTH I INCREASED BY 10%` : 'AASHTO LRFD 3.4.3.1'}` };
  }
  const jackTys = C => (C.G.sup.length > 2 && jackOn(C).m === 'girder' ? ['A', 'B'] : ['A']);
  /* the notes as a block of blockPages */
  function jackNotes(C) {
    const J = window.SBDJacking, c = jackOn(C), F = J.factors(C.P, c), I16 = v => `${X_().frac(v)}"`;
    return { t: 'notes', title: 'JACKING NOTES', wc: 90, lines: [`THE JACKING LOADS ARE FOR REPLACING THE BEARINGS ${F.open ? 'WITH THE BRIDGE OPEN TO TRAFFIC' : 'WITH THE BRIDGE CLOSED TO TRAFFIC'}, ALL GIRDERS OF A BEARING LINE JACKED TOGETHER (${str(F.cite).toUpperCase()}).`,
      ...(c.Rj != null ? [`THE STEEL IS DESIGNED FOR A JACKING LOAD OF ${f1(c.Rj)} KIP AT EACH JACK, AS ENTERED.`] : []),
      `THE CLEAR HEIGHT FOR THE JACK SHALL BE AT LEAST ${I16(J.DEF.hMin)}${c.hc ? ` (${I16(c.hc)} PROVIDED)` : ''}.`, 'THE BEAM SEATS, CAPS AND FOOTINGS SHALL BE DESIGNED FOR THESE LOADS AT THE JACK LOCATIONS WITH THE SUBSTRUCTURE.', 'JACKS, BEARING PLATES, BLOCKING AND THE JACKING PROCEDURE BY THE CONTRACTOR.'] };
  }
  function jack(D, C) {
    const J = window.SBDJacking, c = jackOn(C), G = C.G, P = C.P, h = D.h, g0 = G.girders[0], Wmax = (isB(C) ? 14.75 : 31.75) * D.k, tb = D.layer('TABL', 7);
    const ly = { g: D.layer('GRDR', 5), st: D.layer('GRDR-STIF', 30), d: D.layer('DIMS', 7), t: D.layer('ANNO-TEXT', 7), c: D.layer('CNTR', 8), j: D.layer('TEMP-JACK', 6), x: D.layer('CFRM', 4) }, cl = D.ltype('CENTER');
    const K = detKit(D, ly, h, true), I16 = K.I16, hs = c.hc || 8, room = c.hc ? `CLEAR ${I16(hs)}` : `${I16(J.DEF.hMin)} MIN. CLEAR`, i00 = D.mark();
    const clr = (x, xr, y) => { D.dimV(ly.d, -hs, y, x, xr, ' '); D.text(ly.t, x + 0.6 * h, (y - hs) / 2 - 0.4 * h, 0.8 * h, room); };   // the clear height for the jack, its text beside the dimension
    if (c.m === 'girder') {
      const T = J.stTypes(P, c), B = ((G.stf || {}).bearing || {}).types || {};
      jackTys(C).filter(ty => T[ty] && B[ty] && (!C.ty || C.ty === ty)).forEach(ty => { const s = DW().segAt(g0.segs, g0.bear[ty === 'A' ? 0 : 1]), t = T[ty], b = B[ty], tf = s.botT, D_ = s.D, yT = tf + D_, x = c.x, us = q => { const n = Math.max(1, Math.round(+q.np || 1)); return [...Array(n)].map((_, i) => (i - (n - 1) / 2) * (+q.sp || 12)); };
        const nj = us(t), nb_ = us(b), ed = Math.max(4, +((G.stf.bearing || {}).ed) || 9), xl = ty === 'A' ? -ed : -(nb_[nb_.length - 1] + 14), xr = x + nj[nj.length - 1] + Math.max(14, D_ * 0.25), pl = `${nj.length > 1 ? `${nj.length} PAIRS` : 'ONE PAIR'} PL. ${I16(+t.bt)} x ${I16(+t.tp)}`;
        // elevation: along the girder
        { const i0 = D.mark(); DW().fills.scope(D, () => { [0, tf, yT, yT + s.topT].forEach(y => D.line(ly.g, xl, y, xr, y)); if (ty === 'A') D.line(ly.g, xl, 0, xl, yT + s.topT); else K.brk(xl, -0.5, xl, yT + s.topT + 0.5); K.brk(xr, -0.5, xr, yT + s.topT + 0.5);
            nb_.forEach(u => D.rect(ly.st, u - b.tp / 2, tf, u + b.tp / 2, yT)); nj.forEach(u => D.rect(ly.st, x + u - t.tp / 2, tf, x + u + t.tp / 2, yT));
            D.rect(ly.g, -5, -hs, 5, 0); D.rect(ly.j, x - 3.5, -hs, x + 3.5, -0.6); D.rect(ly.j, x - 5, -0.6, x + 5, 0); D.line(ly.g, xl - 4, -hs, xr, -hs);
            D.line(ly.c, 0, -hs - 4 * h, 0, yT + s.topT + 2 * h, cl); D.line(ly.c, x, -hs - 4 * h, x, yT + s.topT + 2 * h, cl); D.dimH(ly.d, 0, x, -hs - 3 * h, -hs, '<>'); clr(xr + 3 * h, xr, 0);
            D.text(ly.t, -0.4 * h, -hs - 5.2 * h, 0.8 * h, 'CL BEARING', 2); D.text(ly.t, x + 0.4 * h, -hs - 5.2 * h, 0.8 * h, 'CL JACK');
            const xj = x + nj[nj.length - 1] + t.tp / 2; K.ldr([xj, tf + D_ * 0.62], [xr + 3 * h, tf + D_ * 0.62 + 2 * h], `JACKING STIFFENER, ${pl}`); K.ldr([x + 3.5, -hs * 0.75], [x + 3.5 + 3 * h, -hs - 2.5 * h], 'JACK, BY THE CONTRACTOR');
            K.put(i0, D.k, `GIRDER AT THE JACK, ${ty === 'A' ? 'ABUTMENTS' : 'PIERS'}`, [`JACK ${I16(x)} IN FRONT OF THE BEARING CENTERLINE. BEARING STIFFENER TYPE ${ty} AS IN THE BEARING STIFFENER DETAILS.`]); }); }
        // section at the jack
        { const i0 = D.mark(), bt = +t.bt, w = +t.w || J.DEF.w, cp = +t.c || 0; DW().fills.scope(D, () => { D.rect(ly.g, -s.botB / 2, 0, s.botB / 2, tf); D.rect(ly.g, -s.tw / 2, tf, s.tw / 2, yT); D.rect(ly.g, -s.topB / 2, yT, s.topB / 2, yT + s.topT);
            [-1, 1].forEach(sg => { const xi = sg * s.tw / 2, xo = sg * (s.tw / 2 + bt); D.pline(ly.st, [[xi, tf + cp], [xi + sg * cp, tf], [xo, tf], [xo, yT], [xi + sg * cp, yT], [xi, yT - cp]], true); });
            D.rect(ly.j, -3.5, -hs, 3.5, -0.6); D.rect(ly.j, -5, -0.6, 5, 0); D.line(ly.g, -s.botB / 2 - 6, -hs, s.botB / 2 + 6, -hs); D.line(ly.c, 0, -hs - 2 * h, 0, yT + s.topT + 2 * h, cl);
            K.dH(ly.d, s.tw / 2, s.tw / 2 + bt, yT + s.topT + 3 * h, yT, I16(bt)); K.weld([s.tw / 2 + w / 3, tf + D_ * 0.55], [s.tw / 2 + bt + 4 * h, tf + D_ * 0.55 + 3 * h], w, true, 'TYP.');
            K.put(i0, D.k, `SECTION AT THE JACK, ${ty === 'A' ? 'ABUTMENTS' : 'PIERS'}`, [`JACKING STIFFENER ${pl}${nj.length > 1 ? ` @ ${I16(+t.sp || 12)}` : ''}, ${{ cjp: 'CJP GROOVE WELDED TO THE BOTTOM FLANGE', fillet: 'FILLET WELDED TO THE BOTTOM FLANGE: NOT PERMITTED BY AASHTO LRFD 6.10.11.2.1' }[t.conn] || 'MILLED TO BEAR ON THE BOTTOM FLANGE'}, ${I16(w)} FILLET WELDS TO THE WEB.`]); }); } }); }
    else { const CF = window.SBDCrossframes, q = CF.cfDiaEnd({ ...CF.DEF.dia, ...((P.crossframes || {}).dia || {}) }), X = CF.cfDiaSec(q), s = DW().segAt(g0.segs, g0.bear[0]), sp = (G.ys[1] - G.ys[0]) * 12, tf = s.botT, yT = tf + s.D, yb = tf + (s.D - X.d) / 2, aj = c.aj, gp = CF.cfDiaGap ? CF.cfDiaGap(q) : 1, gap = gp > 0 ? gp : 1, i0 = D.mark();
      DW().fills.scope(D, () => { [0, sp].forEach(x => { D.rect(ly.g, x - s.botB / 2, 0, x + s.botB / 2, tf); D.rect(ly.g, x - s.tw / 2, tf, x + s.tw / 2, yT); D.rect(ly.g, x - s.topB / 2, yT, x + s.topB / 2, yT + s.topT); D.rect(ly.g, x - 6, -hs, x + 6, 0); D.line(ly.c, x, -hs - 4 * h, x, yT + s.topT + 2 * h, cl); });
        D.rect(ly.x, gap, yb, sp - gap, yb + X.d); [yb + X.tf, yb + X.d - X.tf].forEach(y => D.line(ly.x, gap, y, sp - gap, y));
        [aj, sp - aj].forEach(x => { D.rect(ly.j, x - 3.5, -hs, x + 3.5, yb - 0.6); D.rect(ly.j, x - c.N / 2, yb - 0.6, x + c.N / 2, yb); }); D.line(ly.g, -s.botB / 2 - 8, -hs, sp + s.botB / 2 + 8, -hs);
        K.dH(ly.d, 0, aj, -hs - 3 * h, -hs, I16(aj)); K.dH(ly.d, sp - aj, sp, -hs - 3 * h, -hs, I16(aj)); K.ldr([aj + 3.5, -hs * 0.4], [sp / 2 - 6 * h, -hs - 5 * h], 'JACKS, BY THE CONTRACTOR'); K.ldr([sp / 2, yb + X.d], [sp / 2 + 3 * h, yb + X.d + 4 * h], `END DIAPHRAGM ${str(X.nm_).toUpperCase()}`);
        clr(sp + s.botB / 2 + 5 * h, sp - aj, yb);
        K.put(i0, D.k, 'JACKS AT THE BEARING LINE (G1 TO G2)', [`A JACK UNDER THE END DIAPHRAGM ${I16(aj)} FROM EACH GIRDER, ON A PLATE ${I16(c.N)} LONG. THE JACKS IN EVERY BAY ALIKE.`]); }); }
    K.layout(0, Wmax);
    if (C.part === 'v') return; const b = D.bbox(i00), N = jackNotes(C);
    const i1 = D.mark(), y1 = DW().notes(D, ly.t, b[0], b[1] - 3 * h, N.title, N.lines, N.wc), q = jackTab(C);
    if (q.rows.length) { const xn = D.bbox(i1)[2] + 5 * h, i2 = D.mark(); DW().table(D, tb, xn, b[1] - 3 * h, q.cols, q.rows, q.title);   // the table beside the notes, under them where it does not fit there
      if (D.bbox(i2)[2] - b[0] > Math.max(Wmax, b[2] - b[0])) { D.E.length = i2; DW().table(D, tb, b[0], y1 - 1.5 * h, q.cols, q.rows, q.title); } }
  }

  /* ---------- fatigue and fracture (dxfFat) ---------- */
  function fat(D, C) {
    const h = D.h, tb = D.layer('TABL', 7), l = D.layer('ANNO-TEXT', 7);
    D.text(l, 0, 3 * h, 1.6 * h, 'FATIGUE AND FRACTURE');
    const [t1, t2] = fatTabs(C), T = DW().table(D, tb, 0, 0, t1.cols, t1.rows, t1.title);
    DW().table(D, tb, 0, T.y - 2 * h, t2.cols, t2.rows, t2.title);
  }
  /* the two tables of the fatigue sheet as { cols, rows, title } (CAD-5: moved here unchanged from fat, which draws them; on paper B the
     sheets of tables, blockPages, where the sheet does not fit) */
  function fatTabs(C) {
    const G = C.G, grp = {}, DET = (window.SBDFatigue && window.SBDFatigue.DET) || [];
    C.RS.pgs.forEach(pg => { const F = C.RS.pg[pg].fat, rows = (F && F.FR && F.FR.rows) || []; rows.forEach(r => { const k = `${r.det}|${r.cat}`; (grp[k] = grp[k] || { det: r.det, cat: r.cat, n: 0, ex: r.name }).n++; }); });
    const nstm = G.nb <= 2 ? 'NSTM' : 'NOT NSTM (LOAD-PATH REDUNDANT)', BW = DW().bwName(G);
    return [{ cols: ['DETAIL', 'CATEGORY', 'NO. OF LOCATIONS', 'EXAMPLE LOCATION'], rows: Object.values(grp).map(q => { const d = DET.find(e => e[0] === q.det); return [str(d ? d[2] : q.det).toUpperCase().slice(0, 70), str(q.cat), String(q.n), str(q.ex || '').toUpperCase().slice(0, 70)]; }),
      title: 'FATIGUE DETAIL CATEGORIES (AASHTO LRFD TABLE 6.6.1.2.3-1), FROM THE FATIGUE & STUDS TAB' },
      { cols: ['MEMBER / COMPONENT', 'TENSION ZONES', 'FRACTURE CLASSIFICATION', 'CHARPY V-NOTCH'], rows: [['GIRDER FLANGES AND WEB', 'POSITIVE MOMENT: BOTTOM FL.; NEGATIVE: TOP FL.', nstm, 'TABLE 6.6.2.1-2, PROJECT TEMP. ZONE'],
        ...(G.splices.length ? [['SPLICE PLATES, FILLERS', 'AS FOR THE GIRDER', nstm, 'AS FOR THE GIRDER']] : []), [`${BW}S, STIFFENERS, CONNECTION PLATES`, '-', 'NOT NSTM', 'TABLE 6.6.2.1-2, NON-NSTM']], title: 'FRACTURE CRITICALITY AND TOUGHNESS' }];
  }

  /* ---------- deck overhang (dxfOH) ---------- */
  function overhang(D, C) {
    const G = C.G, h = D.h, o = { ...((window.SBDConstr || {}).OH_DEF || {}), ...((C.P.constr && C.P.constr.oh) || {}) }, s = G.girders[0].segs[0], dk = G.deck;
    const ly = { g: D.layer('GRDR', 5), dk: D.layer('DECK', 7), br: D.layer('TEMP-BRKT', 6), d: D.layer('DIMS', 7), t: D.layer('ANNO-TEXT', 7), c: D.layer('CNTR', 8) }, cl = D.ltype('CENTER');
    const tf = { b: s.topB, t: s.topT }, bf = { b: s.botB, t: s.botT }, tw = s.tw, Dm = s.D, ts = Math.max(dk.tdeck || 0, dk.ts), hh = dk.haunch, oh = dk.ohL * 12, a = +o.a || 36, HB = window.SBDConstr && window.SBDConstr.hbUse ? window.SBDConstr.hbUse({ deck: { haunch: hh } }, { segments: G.girders[0].segs }, { hb: +o.hb || 54 }) : { ent: +o.hb || 54, lim: hh + tf.t + Dm }, hb0 = HB.ent, hbM = HB.lim, hb = Math.min(hb0, hbM), tX = dk.tX > 0 ? dk.tX : 0;
    // SBSHT (2026-12-29): the deck at its total thickness (was: the structural slab inside, the bracket tab's overhang thickness at the edge, the top sloping
    // between), a thickened overhang below it to the flange tip (tX); the bracket from the deck soffit, hb down to its foot on the web, at most the bottom of the web
    const iO = D.mark(); D.rect(ly.g, -tf.b / 2, -tf.t, tf.b / 2, 0); D.rect(ly.g, -tw / 2, -tf.t - Dm, tw / 2, -tf.t); D.rect(ly.g, -bf.b / 2, -tf.t - Dm - bf.t, bf.b / 2, -tf.t - Dm);
    const dkP = tX > 0 && oh > tf.b / 2 ? [[-oh, hh - tX], [-tf.b / 2, hh - tX], [-tf.b / 2, hh], [48, hh], [48, hh + ts], [-oh, hh + ts]] : [[-oh, hh], [48, hh], [48, hh + ts], [-oh, hh + ts]];
    D.pline(ly.dk, dkP, true); D.line(ly.dk, -tf.b / 2, 0, -tf.b / 2, hh);
    { const FL = DW().fills; if (hh > 0) FL.poly(D, ly.dk, [[-tf.b / 2, 0], [tf.b / 2, 0], [tf.b / 2, hh], [-tf.b / 2, hh]]); }   // SFIL: the haunch (the deck's closed outline is filled as every closed outline of its layer)
    D.line(ly.br, -tw / 2, hh - hb, -tw / 2 - a, hh - 0.01); D.line(ly.br, -tw / 2 - a, hh, -tw / 2, hh); D.line(ly.c, 0, hh + ts + 2 * h, 0, -tf.t - Dm - bf.t - 2 * h, cl);
    D.dimH(ly.d, -oh, 0, hh + ts + 3 * h, hh + ts, 'OVERHANG <>'); D.dimV(ly.d, hh, hh + ts, 48 + 3 * h, 48, 'DECK <> TOTAL'); { const yb = Math.min(hh - hb, -tf.t - Dm - bf.t); D.dimH(ly.d, -tw / 2 - a, -tw / 2, yb - 3 * h, hh - hb, 'a = <>'); } D.dimV(ly.d, hh - hb, hh, -tw / 2 - a - 3 * h, -tw / 2 - a, 'hb = <>');
    DW().vtitle(D, ly.t, (-oh + 48) / 2, D.bbox(iO)[1], 'DECK OVERHANG AND TEMPORARY BRACKET (EXTERIOR GIRDER G1)', { hh: 1.3 });   // MDSTY phase 5 (2026-12-10): the title and its scale under the detail
    // CAD-5 (2026-12-13): paper B (0.125 in text), the design loads note in lines 9 in wide (one line was 13.4 in), the CHECK note raised by its added lines
    const dl = `DESIGN LOADS (CONSTRUCTIBILITY TAB): DECK ${f2(+o.tOH || ts + tX)} IN., FORMS ${(+o.qForm || 0).toFixed(3)} KSF, SCREED ${(+o.wScreed || 0).toFixed(3)} KLF, RAIL ${(+o.wRail || 0).toFixed(3)} KLF, WALKWAY ${(+o.wWalk || 0).toFixed(3)} KLF, CONSTR. LL ${(+o.qCL || 0).toFixed(3)} KSF, FINISHING MACHINE ${f2(+o.Pfm || 0)} KIP. BRACKETS BY THE CONTRACTOR.`;
    const wW = isB(C) ? 9 * D.k : C.wrap ? Math.max(9 * D.k, oh + 48) : 0, DL = wW ? wrapLines(dl, D.th ? D.th(0.8 * h) : 0.8 * h, wW) : [dl], up = (DL.length - 1) * 1.3 * (D.th ? D.th(0.8 * h) : 0.8 * h);
    // Notes to the contractor, in the clear space beside the web under the deck (the scale of the sheet kept); under the title where they do not fit there.
    // SBOHB (2026-12-29): the brackets' torsion resisted by temporary ties and struts (P.constr.oh.tor). SBOHR (2026-12-29): a bracket entered shorter than
    // the girder bears on the web (engine/constructibility.js webText), not calculated here
    const NT = []; if (window.SBDConstr && window.SBDConstr.torCarry && window.SBDConstr.torCarry(o) === 'temp') { const T = window.SBDCrossframes && window.SBDCrossframes.inputsOf ? window.SBDCrossframes.inputsOf(C.P).p.ohT : null; NT.push(`THE CONTRACTOR SHALL DESIGN AND PROVIDE TEMPORARY TIES AND STRUTS BETWEEN THE GIRDERS TO RESIST THE TORSION OF THE OVERHANG BRACKETS ON THE EXTERIOR GIRDERS DURING DECK PLACEMENT${T ? ` (FACTORED ${f2(T.M / 12)} KIP-FT AT EACH ${window.SBDCrossframes.cfDiaOn(C.P.crossframes || {}) ? 'DIAPHRAGM' : 'CROSS-FRAME'} FOR THE DESIGN LOADS ABOVE)` : ''}. THE ${window.SBDCrossframes && window.SBDCrossframes.cfDiaOn(C.P.crossframes || {}) ? 'DIAPHRAGMS' : 'CROSS-FRAMES'} ARE NOT DESIGNED FOR IT.`); }
    if (hb0 < hbM - 0.01) NT.push(`THE BRACKETS AS DESIGNED FOR (hb = ${dFI(hb0)}) BEAR ON THE GIRDER WEB ABOVE THE BOTTOM FLANGE. THE CONTRACTOR SHALL USE BRACKETS CARRIED TO THE BOTTOM FLANGE, OR SUBMIT SIGNED AND SEALED CALCULATIONS OF THE GIRDER WEB FOR THE BRACKET REACTIONS.`);
    if (NT.length) { const b0 = D.bbox(iO), th = D.th ? D.th(0.8 * h) : 0.8 * h, x0 = Math.max(tf.b, bf.b) / 2 + 1.5 * h, y0 = -tf.t - 1.5 * h - th, LN = w => NT.flatMap((t, k) => [...(k ? [''] : []), ...wrapLines(t, th, w)]), Ls = LN(48 - x0), ok = 48 - x0 > 14 * th && y0 - (Ls.length - 1) * 1.5 * th > -tf.t - Dm + h;
      (ok ? Ls : LN(wW || Math.max(oh + 48, 60))).forEach((q, i) => { if (q) D.text(ly.t, ok ? x0 : b0[0], (ok ? y0 : b0[1] - 2.4 * h) - i * 1.5 * th, 0.8 * h, q); }); }
    if (hb0 > hbM + 1e-6) { const fl = ly.t, t = `BRACKET VERTICAL PROJECTION hb LIMITED TO THE DEPTH FROM THE DECK SOFFIT TO THE BOTTOM OF THE WEB (${dFI(hbM)}), AS IN THE CONSTRUCTIBILITY CHECK; ${dFI(hb0)} ENTERED.`;   // SBHB (2026-12-29): the check takes the same limit (was a red CHECK note: the check used the entered hb)
      if (!wW) D.text(fl, -oh, hh + ts + 9 * h, h, t);
      else { const L = wrapLines(t, h, wW); L.forEach((q, i) => D.text(fl, -oh, hh + ts + 9 * h + up + (L.length - 1 - i) * 1.4 * h, h, q)); } }   // SBELB: paper B, in lines 9 in wide (one line was 16.5 in, wider than the sheet's drawing area at every scale)
    DL.forEach((q, i) => D.text(ly.t, -oh, hh + ts + 5.4 * h + up - i * 1.3 * (D.th ? D.th(0.8 * h) : 0.8 * h), 0.8 * h, q));
  }

  /* ---------- bearing stiffeners (dxfBS) ---------- */
  /* BSDET (2026-12-12, engineer: "very detailed" bearing stiffener details): per stiffener type, one row of views (wrapped on paper B):
       SECTION: the girder cross-section at the bearing, as before, at the sheet scale (now also the fillet weld symbol to the top flange);
       ELEVATION AT BEARING (sheet scale): the plates edge-on along the girder, the pairs at their spacing centered on the bearing
         centerline, the fillet welds to the top flange, the bottom end callout;
       SECTION THRU STIFFENERS (plan at mid-depth, sheet scale): the web, both plates of each pair, the four fillet welds of each plate
         to the web, the bottom flange beyond;
       BOTTOM END and TOP END (enlarged, 6" = 1'-0"): the corner clip clearing the flange-to-web fillet welds (none drawn on a rolled
         shape); the bottom end as the Stiffeners tab sets it: milled to bear or CJP groove welded (AASHTO LRFD 6.10.11.2.1; fillet welds
         flagged as not permitted there); the top end fillet welded to the top flange on both faces of each plate with the
         stiffener-to-web weld size (engineer 2026-12-12; the model has no top-end input). The stiffener-to-web welds stop at the clips. */
  function bs(D, C) {
    const G = C.G, P = G.P || C.P || {}, h = D.h, ly = { g: D.layer('GRDR', 5), st: D.layer('GRDR-STIF', 30), d: D.layer('DIMS', 7), t: D.layer('ANNO-TEXT', 7), c: D.layer('CNTR', 8) }, cl = D.ltype('CENTER'), g0 = G.girders[0], types = ((G.stf || {}).bearing || {}).types || {};
    // paper B: one type per sheet pair (C.ty), the section, elevation and plan (C.only 'main') and the enlarged ends ('end') on separate sheets
    const used = C.ty ? [C.ty] : G.sup.length > 2 ? ['A', 'B'] : ['A'], Wmax = (isB(C) ? 14.75 : 31.75) * D.k, onV = k => !C.only || C.only === k; let yRow = 0;
    // CAD-4 (2026-12-13): paper D, the enlarged ends at 6", else 4", else 3" = 1'-0", the largest at which the type's views fit its share of the area
    const drawTy = (ty, vkE) => { const t = types[ty]; if (!t) return true; const kb = ty === 'A' ? 0 : 1, s = DW().segAt(g0.segs, g0.bear[kb]), Dm = s.D, tw = s.tw, bft = s.topB, bfb = s.botB, tfb = s.botT, tft = s.topT, c = +t.c || 0, bt = +t.bt, tp = +t.tp, np = Math.max(1, Math.round(+t.np || 1));
      const K = detKit(D, ly, h, true), I16 = K.I16, iT = D.mark(), w = +t.w || 0.3125, sp = +t.sp || 12, conn = t.conn || 'milled', us = [...Array(np)].map((_, i) => (i - (np - 1) / 2) * sp);
      const fw = rlA(s) ? 0 : fwSize(P, s), L = Math.max((np - 1) * sp / 2 + 8, 10);   // the ANNO-FLAG layer is made only when a flag is drawn (the set's layer table is otherwise unchanged)
      const cTxt = { cjp: 'CJP GROOVE WELDED TO THE BOTTOM FLANGE', fillet: 'FILLET WELDED TO THE BOTTOM FLANGE: NOT PERMITTED BY AASHTO LRFD 6.10.11.2.1 (MILL TO BEAR OR CJP; SEE THE STIFFENERS TAB)' }[conn] || 'MILLED TO BEAR ON THE BOTTOM FLANGE';
      const bot = (tip, from) => conn === 'cjp' ? weld(D, ly.t, tip[0], tip[1], '', false, 'cjp', 'CJP', 1) : conn === 'fillet' ? (K.weld(tip, from, w, true, 'NOT PERMITTED'), 0) : K.ldr(tip, from, 'MILL TO BEAR');
      // ---- SECTION (as before) ----
      if (onV('main')) { const i0 = D.mark(); DW().fills.scope(D, () => { const x0 = 0, yb = 0, yw0 = tfb, yw1 = tfb + Dm;
        D.rect(ly.g, x0 - bfb / 2, yb, x0 + bfb / 2, yw0); D.rect(ly.g, x0 - tw / 2, yw0, x0 + tw / 2, yw1); D.rect(ly.g, x0 - bft / 2, yw1, x0 + bft / 2, yw1 + tft);
        [-1, 1].forEach(sg => { const xi = x0 + sg * tw / 2, xo = x0 + sg * (tw / 2 + bt); D.pline(ly.st, [[xi, yw0 + c], [xi + sg * c, yw0], [xo, yw0], [xo, yw1], [xi + sg * c, yw1], [xi, yw1 - c]], true); });
        D.line(ly.c, x0, yb - 2 * h, x0, yw1 + tft + 2 * h, cl);
        D.dimH(ly.d, x0 + tw / 2, x0 + tw / 2 + bt, yw1 + tft + 3 * h, yw1, 'b = <>'); D.dimH(ly.d, x0 - bfb / 2, x0 + bfb / 2, yb - 3 * h, yb);
        D.dimV(ly.d, yw0, yw1, x0 + bfb / 2 + 3 * h, x0 + tw / 2 + bt, 'D = <>'); if (c > 0) { const xc = x0 - tw / 2 - bt - 3 * h; D.dimV(ly.d, yw0, yw0 + c, xc, x0 - tw / 2, ' '); D.text(ly.t, xc - 0.6 * h, yw0 + c / 2, 0.8 * h, `CLIP ${I16(c)}`, 2); }
        weld(D, ly.t, x0 + tw / 2, yw0 + Dm * 0.6, I16(w), true, 'fillet', 'TYP.');   // BSDET: the size to 1/16 in (before dIn, to 1/8: a 5/16 in weld read 3/8)
        K.weld([x0 - tw / 2 - c - (bt - c) / 2, yw1], [x0 - tw / 2 - bt - 2 * h, yw1 - 4 * h], w, true, 'TOP FL.');
        K.put(i0, D.k, `BEARING STIFFENER TYPE ${ty}`, [`${np} PAIR${np > 1 ? 'S' : ''} PL. ${I16(bt)} x ${I16(tp)}${np > 1 ? ` @ ${I16(sp)}` : ''}, ${cTxt.split(':')[0]}, ${I16(w)} FILLET WELDS TO THE WEB AND TO THE TOP FLANGE.`, str(`${t.name || ''} (${ty === 'A' ? 'ABUTMENTS' : 'PIERS'}; STIFFENERS TAB)`).toUpperCase()]); }); }
      // ---- ELEVATION AT BEARING ----
      if (onV('main')) { const i0 = D.mark(); DW().fills.scope(D, () => { const yw0 = tfb, yw1 = tfb + Dm, yT = yw1 + tft;
        [0, yw0, yw1, yT].forEach(y => D.line(ly.g, -L, y, L, y)); [-L, L].forEach(x => K.brk(x, -0.5, x, yT + 0.5));
        us.forEach(u => { D.rect(ly.st, u - tp / 2, yw0, u + tp / 2, yw1); [-1, 1].forEach(sg => { const x = u + sg * tp / 2; D.pline(ly.st, [[x, yw1], [x + sg * w, yw1], [x, yw1 - w]], true);
          if (conn === 'fillet') D.pline(ly.st, [[x, yw0], [x + sg * w, yw0], [x, yw0 + w]], true); }); });
        D.line(ly.c, 0, -4 * h, 0, yT + 2 * h, cl); D.text(ly.t, 0.4 * h, -4 * h, 0.8 * h, 'CL BEARING');
        const xe = us[np - 1] + tp / 2; K.dH(ly.d, us[0] - tp / 2, us[0] + tp / 2, yT + 3 * h, yT, I16(tp)); if (np > 1) K.dH(ly.d, us[0], us[np - 1], yT + 5.4 * h, yT, (np > 2 ? `${np - 1} @ ${I16(sp)}` : I16(sp)));
        K.weld([xe + w / 3, yw1 - w / 3], [xe + 4 * h, yw1 - 4 * h], w, true, 'TOP FL.'); bot([xe, yw0 + (conn === 'fillet' ? w / 3 : 0)], [xe + 4 * h, yw0 + 4 * h]);
        K.put(i0, D.k, 'ELEVATION AT BEARING', [`PLATES ${I16(tp)} THICK, ${np > 1 ? `${np} PAIRS @ ${I16(sp)}, CENTERED ON` : 'ONE PAIR ON'} THE BEARING CENTERLINE. BOTTOM END ${cTxt}. TOP END FILLET WELDED TO THE TOP FLANGE ON BOTH FACES OF EACH PLATE, ${I16(w)}.`]); }); }
      // ---- SECTION THRU STIFFENERS (plan) ----
      if (onV('main')) { const i0 = D.mark(); DW().fills.scope(D, () => { const B2 = bfb / 2;
        [-B2, B2].forEach(y => D.line(ly.g, -L, y, L, y)); D.rect(ly.g, -L, -tw / 2, L, tw / 2); [-L, L].forEach(x => K.brk(x, -B2 - 0.5, x, B2 + 0.5));
        us.forEach(u => [-1, 1].forEach(sg => { D.rect(ly.st, u - tp / 2, sg * tw / 2, u + tp / 2, sg * (tw / 2 + bt));
          [-1, 1].forEach(sx => { const x = u + sx * tp / 2, y = sg * tw / 2; D.pline(ly.st, [[x, y], [x + sx * w, y], [x, y + sg * w]], true); }); }));
        D.line(ly.c, 0, -B2 - 2 * h, 0, B2 + 2 * h, cl); D.line(ly.c, -L - 1, 0, L + 1, 0, cl);
        const xe = us[np - 1] + tp / 2; K.dV(ly.d, tw / 2, tw / 2 + bt, D.th ? Math.max(L + 3 * h, xe + 14 * h, xe + 4 * h + K.wLen(w, 'TYP.') + 2.6 * h) : L + 3 * h, xe, I16(bt)); K.dH(ly.d, us[0] - tp / 2, us[0] + tp / 2, -B2 - 3 * h, -tw / 2 - bt, I16(tp));   // CAD-4: the width dimension on D past the weld symbol's reference line (CAD-6: and past its TYP. note)
        if (np > 1) K.dH(ly.d, us[0], us[np - 1], -B2 - 5.4 * h, -tw / 2 - bt, (np > 2 ? `${np - 1} @ ${I16(sp)}` : I16(sp)));
        K.weld([xe + w / 3, tw / 2 + w / 3], [xe + 4 * h, tw / 2 + bt * 0.6], w, true, 'TYP.');
        K.put(i0, D.k, 'SECTION THRU STIFFENERS', [`EACH PLATE FILLET WELDED TO THE WEB ON BOTH FACES, ${I16(w)}, FROM CLIP TO CLIP (${I16(Dm - 2 * c)}). BOTTOM FLANGE SHOWN BEYOND.`]); }); }
      // ---- BOTTOM END / TOP END (enlarged) ----
      const H = Math.max(6, c + 4), xr = tw / 2 + bt, xl = -tw / 2 - 3;
      const end = (K, vk0, top) => { const vk = Math.min(vk0, D.k), m = D.k / vk, M = v => v * m, I16 = K.I16; const i0 = D.mark(); DW().fills.scope(D, () => { const sy = top ? -1 : 1, yF = top ? H : tfb, yO = top ? H + tft : 0, yS = top ? 0 : tfb + H;   // yF: the flange face the stiffener meets; yO: its other face; yS: the break
        D.line(ly.g, M(xl), M(yO), M(xr + 2), M(yO)); D.line(ly.g, M(xl), M(yF), M(-tw / 2), M(yF)); D.line(ly.g, M(xr), M(yF), M(xr + 2), M(yF)); [xl, xr + 2].forEach(x => K.brk(M(x), M(Math.min(yF, yO)) - 0.3 * h, M(x), M(Math.max(yF, yO)) + 0.3 * h));
        [-1, 1].forEach(sg => D.line(ly.g, M(sg * tw / 2), M(yF), M(sg * tw / 2), M(yS))); K.brk(M(-tw / 2), M(yS), M(xr), M(yS));
        D.pline(ly.st, [[M(tw / 2), M(yS)], [M(tw / 2), M(yF + sy * c)], [M(tw / 2 + c), M(yF)], [M(xr), M(yF)], [M(xr), M(yS)]], false);
        if (fw > 0) [-1, 1].forEach(sg => D.pline(ly.g, [[M(sg * tw / 2), M(yF)], [M(sg * (tw / 2 + fw)), M(yF)], [M(sg * tw / 2), M(yF + sy * fw)]], true));
        if (c > 0) K.ldr([M(tw / 2 + c / 2), M(yF + sy * c / 2)], [M(tw / 2 + c) + 4 * h, M(yF + sy * c) + sy * 4 * h], `CLIP ${I16(c)} x ${I16(c)}`);
        if (fw > 0) K.weld([M(-tw / 2 - fw / 3), M(yF + sy * fw / 3)], [M(-tw / 2) - 13 * h, M(yF) + sy * 5 * h], fw, false, 'FL.-TO-WEB');
        const tip = [M(xr - Math.min(1, bt / 3)), M(yF)], from = [M(xr) + 3 * h, M(yF) + sy * 4 * h];
        if (top) K.weld(tip, from, w, true, 'EACH PL.'); else bot(tip, from);
        K.put(i0, vk, `${C.o && C.o.set ? `BEARING STIFFENER TYPE ${ty}, ` : ''}${top ? 'TOP END' : 'BOTTOM END'}`, [top ? `FILLET WELDED TO THE TOP FLANGE ON BOTH FACES OF EACH PLATE, ${I16(w)} (THE STIFFENER-TO-WEB WELD SIZE).` : `${cTxt} (AASHTO LRFD 6.10.11.2.1).`,
          `${c > 0 ? `CLIP ${I16(c)} x ${I16(c)}${fw > 0 ? ` CLEARS THE ${I16(fw)} FLANGE-TO-WEB FILLET WELD` : ''}; ` : ''}THE STIFFENER-TO-WEB WELDS STOP AT THE CLIP.`]); });
        if (!top && conn === 'fillet') D.text(D.layer('ANNO-FLAG', 1), 0, D.bbox(i0)[1] - 2 * h, 0.8 * h, 'CHECK: FILLET WELDS TO THE BOTTOM FLANGE ARE NOT PERMITTED (AASHTO LRFD 6.10.11.2.1).'); };
      if (C.only !== 'end') { if (!C.only) { end(K, vkE, false); end(K, vkE, true); } K.layout(yRow, Wmax); }
      // paper B, the ends' sheet: the largest of 6", 4", 3" and 2" = 1'-0" at which both fit the drawing area (14.75 x 7.5 in on paper)
      else { const i = D.mark(); for (const vk0 of [2, 3, 4, 6]) { const K2 = detKit(D, ly, h, true); end(K2, vk0, false); end(K2, vk0, true); K2.layout(yRow, Wmax); const b = D.bbox(i);
        if (vk0 === 6 || ((b[2] - b[0]) / D.k <= 14.75 && (b[3] - b[1]) / D.k <= 7.5)) break; D.E.length = i; } }
      const bT = D.bbox(iT); yRow = bT[1] - 12 * h; return bT[3] - bT[1] <= 17.45 * D.k / used.length - 12 * h && bT[2] - bT[0] <= Wmax; };
    used.forEach(ty => { const iTy = D.mark(), y0 = yRow; for (const vkE of (C.only || isB(C) ? [2] : [2, 3, 4])) { D.E.length = iTy; yRow = y0; if (drawTy(ty, vkE)) break; } });
  }


  /* ---------- cross-frame or diaphragm (dxfCF) ---------- */
  /* SBXF (2026-11-13): drawn from the first plate girder's depth as before (inputsOf bays: false) when every bay has one depth; SBXF2 below */
  /* SBXF2 (2026-11-13; engineer decision SB-21, the engineer's request for this DXF change): with girder types whose bays differ in depth
     (each bay the shallower of its two girders, engine/crossframes.js bayDepths), one detail per distinct bay depth (h and the girder depth d
     of the bay's shallower girder), drawn with that girder's plates and labelled with its bays, one below the other. One distinct depth (equal
     depths) or a project saved before girder types: cfDetail(D, C, null), the drawing as before, byte for byte. */
  const cfGroups = P => window.SBDCrossframes.bayGroups(P);   // SB-23: the grouping moved to engine/crossframes.js bayGroups (unchanged), shared with the Cross-frames tab's Download DXF
  /* DIADET (2026-12-12, engineer: "very detailed diaphragm connection details, to scale"): under the diaphragm elevations, four enlarged
     views, each drawn at its own scale (a magnification m of the sheet's plot scale; its dimensions give the true lengths, its title its
     scale; the title block then reads AS NOTED):
       A. CONNECTION DETAIL: the intermediate diaphragm's end at a girder, elevation, at 3" = 1'-0" (paper D): girder web, connection plate,
          diaphragm end (copes), bolts, every distance dimensioned, the cut A-A.
       B. SECTION A-A: plan cut at mid-depth of the girder, same scale: girder web, connection plate, diaphragm web lapped on one face of the
          plate, the bottom flange beyond, the bolts (heavy hex head and nut, hardened washers), the fillet welds of the plate to the web.
       C. CONNECTION PLATE: the plate alone at 1 1/2" = 1'-0": size, corner clips, holes, the fillet welds to the web and to both flanges
          (engineer 2026-12-12: connection plates welded to both flanges, AASHTO LRFD 6.6.1.3.1).
       D. BENT PLATE AT BEARING (skew only): plan of the end diaphragm's connection to the bearing stiffener with a bent plate (engineer
          2026-12-12): one leg bolted to the stiffener, the other to the diaphragm web, bent through the skew angle.
     Bolt hardware drawn to the heavy hex proportions of ASTM F3125 bolts with A563 nuts and F436 washers: head across flats 1.5d + 1/8,
     head height 0.625d, nut height d, washer 2d diameter x 5/32. Holes standard, d + 1/16 (AASHTO LRFD Table 6.13.2.4.2-1).
     Bent plate: thickness of the intermediate connection plate; each leg's bolt line 2 in from the bend, the minimum edge distance (R.emin,
     as the connection checks) beyond it; minimum inside bend radius 1.5t. Display only: no result changes. */
  // paper B: the details at the largest of the paper D scales, 2/3 of them (3" -> 2" = 1'-0") and half of them that fits the drawing
  // area (14.75 x 7.5 in on paper; a view's paper size does not depend on the sheet scale); half where none fits
  function diaDet(D, V) { if (!V.B && !D.th) return diaDet0(D, V, 1); const i = D.mark();
    if (!V.B) {   // CAD-4: paper D (0.125 in text): the details at a coarser view scale (1.5, 2 x) when the sheet would not fit 31.75 x 17.45 in
      for (const f of [1, 1.5]) { diaDet0(D, V, f); const b = D.bbox(V.i0); if (!isFinite(b[0]) || ((b[2] - b[0]) / D.k <= 31.75 && (b[3] - b[1]) / D.k <= 17.45)) return; D.E.length = i; }
      return diaDet0(D, V, 2); }
    for (const f of [1, 1.5]) { diaDet0(D, V, f); const b = D.bbox(i); if (!isFinite(b[0]) || ((b[2] - b[0]) / D.k <= 14.75 && (b[3] - b[1]) / D.k <= 7.5)) return; D.E.length = i; }
    diaDet0(D, V, 2); }
  /* DIADET / BSDET (2026-12-12): the helpers of the enlarged detail views (moved unchanged from diaDet0): dimensions whose value goes beside
     them when narrower than it, views recorded as drawn at the origin and laid out in rows at the end, break lines, leaders, fillet weld
     symbols, titles with the view's own scale and notes */
  function detKit(D, ly, h, flipR) {   // flipR (BSDET): a weld arrow right of its leader's start gets its reference line on the left
    const I16 = v => `${X_().frac(v)}"`;
    // a dimension narrower than its text: the text beside it, right of the right extension line (else the extension lines cross it)
    const dH = (l, x1, x2, y, yr, t) => { const w = 0.62 * (D.th ? D.th(0.8 * h) / 0.8 : h) * String(t).length; if (Math.abs(x2 - x1) >= w + 0.6 * h) return D.dimH(l, x1, x2, y, yr, t);
      D.dimH(l, x1, x2, y, yr, ' '); D.text(ly.t, Math.max(x1, x2) + 0.5 * h, y + 0.3 * h, 0.8 * h, t); };
    const dV = (l, y1, y2, x, xr, t) => { const w = 0.62 * (D.th ? D.th(0.8 * h) / 0.8 : h) * String(t).length; if (Math.abs(y2 - y1) >= w + 0.6 * h) return D.dimV(l, y1, y2, x, xr, t);
      D.dimV(l, y1, y2, x, xr, ' '); D.text(ly.t, x + 0.6 * h, Math.min(y1, y2) - 1.1 * h, 0.8 * h, t); };   // lengths to 1/16 in (fmtIn rounds to 1/8: a 5/16 in weld, a 15/16 in hole)
    const views = [];
    // each view drawn at the origin and kept as it is; laid out at the end (rows no wider than the drawing area)
    const put = (i0, vk, t, n) => { const v = { i0, vk, t, n, b: D.bbox(i0) }; if (views.length) views[views.length - 1].i1 = i0; views.push(v); };
    const mv = (v, dx, dy) => { for (let i = v.i0; i < v.i1; i++) { const e = D.E[i]; e.pts.forEach(p => { p[0] += dx; p[1] += dy; }); if (e.pp) e.pp.forEach(p => { p[0] += dx; p[1] += dy; }); } };
    const brk = (x1, y1, x2, y2) => { const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, L = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / L, uy = (y2 - y1) / L, a = 0.35 * h;
      D.pline(ly.c, [[x1 - ux * h, y1 - uy * h], [mx - ux * a, my - uy * a], [mx - ux * a / 2 - uy * a * 1.6, my - uy * a / 2 + ux * a * 1.6], [mx + ux * a / 2 + uy * a * 1.6, my + uy * a / 2 - ux * a * 1.6], [mx + ux * a, my + uy * a], [x2 + ux * h, y2 + uy * h]]); };
    const ldr = (tip, from, s, j) => { D.line(ly.d, from[0], from[1], tip[0], tip[1]); DW().arrow(D, ly.d, tip, from); const L = String(s).split('\n');
      L.forEach((t, i) => D.text(ly.t, from[0] + (j === 2 ? -0.4 * h : 0.4 * h), from[1] - 0.4 * h - i * 1.25 * 0.8 * h, 0.8 * h, t, j || 0)); D.line(ly.d, from[0], from[1], from[0] + (j === 2 ? -0.3 * h : 0.3 * h), from[1]); };
    // fillet weld symbol: leader to tip from the reference line's start; the fillet on the arrow side (and the other side with both); size left of it
    const weld = (tip, from, w, both, tail) => { D.line(ly.d, from[0], from[1], tip[0], tip[1]); DW().arrow(D, ly.d, tip, from); const y = from[1], s = D.th ? D.th(0.7 * h) : 0.7 * h, a = D.th ? Math.max(3.4 * h, DW().fit.txW(I16(w), s) + 0.6 * s) : 3.4 * h, L = D.th ? 7 * h + a - 3.4 * h : 7 * h, rt = !!flipR && tip[0] > from[0] + 1e-9, x0 = rt ? from[0] - L : from[0], xs = x0 + a;   // CAD-4: on D the symbol (and the line) moved right to clear the size text's floored width
      D.line(ly.d, x0, y, x0 + L, y); D.pline(ly.d, [[xs, y], [xs, y - s], [xs + s, y]], false); if (both) D.pline(ly.d, [[xs, y], [xs, y + s], [xs + s, y]], false);
      D.text(ly.t, xs - 0.25 * h, y - 0.85 * s, 0.7 * h, I16(w), 2); if (both) D.text(ly.t, xs - 0.25 * h, y + 0.2 * s, 0.7 * h, I16(w), 2);
      if (tail && rt) { D.pline(ly.d, [[x0 - 0.6 * h, y + 0.5 * h], [x0, y], [x0 - 0.6 * h, y - 0.5 * h]], false); D.text(ly.t, x0 - 0.9 * h, y - 0.35 * h, 0.7 * h, tail, 2); }
      else if (tail) { D.pline(ly.d, [[x0 + L + 0.6 * h, y + 0.5 * h], [x0 + L, y], [x0 + L + 0.6 * h, y - 0.5 * h]], false); D.text(ly.t, x0 + L + 0.9 * h, y - 0.35 * h, 0.7 * h, tail); } };
    // a bolt seen side-on through plies from s0 to s1 (along the unit vector n from point o on the shank axis; s in model inches, m the view's
    // magnification): washer, head on the s0 side, washer and nut on the s1 side (moved here from diaDet0 unchanged for SPLDET; db the bolt diameter)
    const boltS = (o, n, s0, s1, m, db) => { const u = [-n[1], n[0]], P = (s, t) => [o[0] + (n[0] * s + u[0] * t) * m, o[1] + (n[1] * s + u[1] * t) * m];
      const box = (sa, sb, w) => D.pline(ly.bo, [P(sa, -w / 2), P(sb, -w / 2), P(sb, w / 2), P(sa, w / 2)], true), wt = 5 / 32, F = 1.5 * db + 0.125;
      box(s0 - wt, s0, 2 * db); box(s0 - wt - 0.625 * db, s0 - wt, F); box(s1, s1 + wt, 2 * db); box(s1 + wt, s1 + wt + db, F);
      D.line(ly.bo, ...P(s0 - wt, -db / 2), ...P(s1 + wt + db + 0.25, -db / 2)); D.line(ly.bo, ...P(s0 - wt, db / 2), ...P(s1 + wt + db + 0.25, db / 2));
      D.line(ly.bo, ...P(s1 + wt + db + 0.25, -db / 2), ...P(s1 + wt + db + 0.25, db / 2)); D.line(ly.c, ...P(s0 - wt - 0.625 * db - 0.4, 0), ...P(s1 + wt + db + 0.65, 0)); };
    const title = (cx, yb, t, vk, notes, w) => { const T = typeof t === 'object' ? t : { t }; let y = DW().vtitle(D, ly.t, cx, yb, T.t, { hh: 1.3, vs: vk, bub: T.bub }) - 0.66 * h; (notes || []).filter(Boolean).forEach(s => { y -= wtext(D, ly.t, cx - w / 2, y, h * 0.8, s, w) * (D.th ? 1.4 * D.th(0.8 * h) : 1.12 * h) + 0.28 * h; }); };   // CAD-2: t = { t, bub } a section title with its bubble
    // ---- layout: rows left to right, each no wider than the drawing area (paper D 31.75 in, B 14.75 in); in each row the tops aligned and
    //      the titles, scales and notes on one line under the row's lowest view; the next row 6 h under the longest notes ----
    const layout = (yTop0, Wmax, x0) => { if (!views.length) return; views[views.length - 1].i1 = D.mark();   // x0 (SPLDET): the rows' left edge (default 0)
    const gap = (D.th && !D.pB ? 7 : 10) * h, rows = [[]]; let wr = 0;   // CAD-4: 7 h between views on paper D (0.125 in text), 10 h on B
    views.forEach(v => { const w = Math.max(v.b[2] - v.b[0], 30 * h); if (rows[rows.length - 1].length && wr + w > Wmax) { rows.push([]); wr = 0; } rows[rows.length - 1].push(v); v.w = w; wr += w + gap; });
    // CAD-5 (2026-12-13): paper B (0.125 in text), the width a row leaves under Wmax shared among its views' notes (fewer lines)
    if (D.pB) rows.forEach(r => { const sp = Wmax - r.reduce((a, v) => a + v.w, 0) - gap * (r.length - 1); if (sp > 0) r.forEach(v => { v.w += sp / r.length; }); });
    let yTop = yTop0; rows.forEach(r => { let x = x0 || 0; r.forEach(v => { const dx = D.pB ? Math.max(0, (v.w - (v.b[2] - v.b[0])) / 2) : 0; mv(v, x + dx - v.b[0], yTop - v.b[3]); v.cx = x + dx + (v.b[2] - v.b[0]) / 2; v.yb = yTop - (v.b[3] - v.b[1]); x += v.w + gap; });   // CAD-5: paper B, each view centred in its share (dx)
      const yb = Math.min(...r.map(v => v.yb)), i0 = D.mark(); r.forEach(v => title(v.cx, yb, v.t, v.vk, v.n, v.w)); yTop = D.bbox(i0)[1] - 6 * h; }); };
    const wLen = (w, tail) => { const s = D.th ? D.th(0.7 * h) : 0.7 * h, a = D.th ? Math.max(3.4 * h, DW().fit.txW(I16(w), s) + 0.6 * s) : 3.4 * h, L = D.th ? 7 * h + a - 3.4 * h : 7 * h;   // CAD-6: weld's reference line and its tail text, from the line's start (as weld draws them, not flipped)
      return L + (tail ? 0.9 * h + DW().fit.txW(tail, s) : 0); };
    return { I16, dH, dV, views, put, mv, brk, ldr, weld, wLen, boltS, title, layout };
  }
  function diaDet0(D, V, f) {
    const { i0: iV, ly, h, Dt, Dm, tw, bf, tf, cp, cpE, q, Xs, g, ec, nbl, sp, nl, gl, cpI, qe, Xe, ece, nbe, spe, nle, gl2, th, em, wcp, db } = V;
    const { I16, dH, dV, put, brk, ldr, weld, title, layout, boltS: bS } = detKit(D, ly, h);
    const mOf = v => { const vk = Math.min(f * v, D.k); return { m: D.k / vk, vk }; };   // a view at its own scale vk (in = vk in), not finer than the sheet's
    const hole = db + (db < 1.125 - 1e-9 ? 0.0625 : 0.125), yTop0 = D.bbox(iV)[1] - (D.th && !D.pB ? 6 : 14) * h;   // standard hole (AASHTO LRFD Table 6.13.2.4.2-1)
    const boltE = (x, y, m) => { D.circle(ly.bo, x, y, hole / 2 * m); D.line(ly.c, x - 0.7 * hole * m, y, x + 0.7 * hole * m, y); D.line(ly.c, x, y - 0.7 * hole * m, x, y + 0.7 * hole * m); };
    const boltS = (o, n, s0, s1, m) => bS(o, n, s0, s1, m, db);   // the kit's (SPLDET: moved there unchanged)
    const yC = Dt / 2, bolts = (nb, s) => [...Array(nb)].map((_, i) => yC + (i - (nb - 1) / 2) * s), out = nl === 2 ? ec + gl : ec, xFree = tw / 2 + cp.bs;
    const lines = nl === 2 ? [ec, ec + gl] : [ec], yB = bolts(nbl, sp), y0 = (Dt - Xs.d) / 2, y1 = y0 + Xs.d, bN = `${nl * nbl} - ${I16(db)} DIA. H.S. BOLTS, ${I16(hole)} DIA. HOLES`;

    // chain (SBSHT): bolt-line dimensions as one chain, a text too wide for its run on a row beyond it with a leader (two narrow texts side by side overlapped)
    const chain = (xs, y, yr, dir, m) => DW().fit.chainFit(D, ly.d, xs.map(x => [x * m, yr]), y, dir, { txt: (a, b, n, d) => n > 1 ? `${n}@${I16(d / m)}` : I16((b - a) / m) });
    const on = k => !V.only || V.only.includes(k);
    // ---- A. connection detail (elevation) ----
    if (on('A')) { const { m, vk } = mOf(4), i0 = D.mark(); DW().fills.scope(D, () => { const M = v => v * m, xR = out + 7, yLo = y0 - 3, yHi = y1 + 3;
      D.line(ly.g, M(-tw / 2), M(yLo), M(-tw / 2), M(yHi)); D.line(ly.g, M(tw / 2), M(yLo), M(tw / 2), M(yHi)); D.line(ly.c, 0, M(yLo - 1.5), 0, M(yHi + 1.5), D.ltype('CENTER'));
      D.line(ly.cp, M(xFree), M(yLo), M(xFree), M(yHi)); brk(M(-tw / 2 - 1), M(yLo), M(xFree + 1), M(yLo)); brk(M(-tw / 2 - 1), M(yHi), M(xFree + 1), M(yHi));
      const cT = cpI ? cpI.cT : 0, cB = cpI ? cpI.cB : 0, cL = cpI ? cpI.cL : 0;
      D.pline(ly.x, [[M(xR), M(y0)], [M(g + (cB > 0 ? cL : 0)), M(y0)], ...(cB > 0 ? [[M(g + cL), M(y0 + cB)], [M(g), M(y0 + cB)]] : []), ...(cT > 0 ? [[M(g), M(y1 - cT)], [M(g + cL), M(y1 - cT)]] : []), [M(g + (cT > 0 ? cL : 0)), M(y1)], [M(xR), M(y1)]], false);
      D.line(ly.x, M(g + (cB > 0 ? cL : 0)), M(y0 + Xs.tf), M(xR), M(y0 + Xs.tf)); D.line(ly.x, M(g + (cT > 0 ? cL : 0)), M(y1 - Xs.tf), M(xR), M(y1 - Xs.tf)); brk(M(xR), M(y0 - 1), M(xR), M(y1 + 1));
      lines.forEach(x => yB.forEach(y => boltE(M(x), M(y), m)));
      const yD = M(yHi) + 3 * h; dH(ly.d, 0, M(g), yD, M(y1), I16(g)); const cA = chain([0, ...lines, xFree], yD + 2.4 * h, M(y1), 1, m); dH(ly.d, M(tw / 2), M(xFree), Math.max(yD + 4.8 * h, cA.edge + 1.6 * h), M(y1), `PL. ${I16(cp.bs)}`);
      const xV = M(xR) + 3 * h; dV(ly.d, M(y0), M(yB[0]), xV, M(out), I16(yB[0] - y0)); if (nbl > 1) dV(ly.d, M(yB[0]), M(yB[nbl - 1]), xV, M(out), `${nbl - 1} @ ${I16(sp)}`);
      dV(ly.d, M(yB[nbl - 1]), M(y1), xV, M(out), I16(y1 - yB[nbl - 1])); dV(ly.d, M(y0), M(y1), xV + 3 * h, M(xR), `${Xs.nm_} ${I16(Xs.d)}`);
      if (cB > 0 || cT > 0) ldr([M(g + cL / 2), M(cB > 0 ? y0 + cB : y1 - cT)], [M(g + cL / 2) + 2 * h, M(cB > 0 ? y0 : y1) + (cB > 0 ? -4 : 4) * h], `COPE ${I16(cL)} x ${I16(cB > 0 ? cB : cT)}, ${I16(cpI.cR)} MIN. R.`);
      D.text(ly.t, h * 0.4, M(yLo - 1.5) + 0.3 * h, 0.8 * h, 'CL GIRDER');
      DW().cutMark(D, ly.d, [-M(tw / 2) - 4 * h, M(yC)], [M(xR) + 13 * h, M(yC)], [0, -1], 'dia');   // the cut, looking down (CAD-2: the MassDOT section symbol; was two arrows lettered A)
      ldr([M((out + xR) / 2), M(y1 - Xs.tf - 1)], [M(xR) + 2 * h, M(y1) + 6.5 * h], `${Xs.nm_} DIAPHRAGM`); ldr([M(lines[0]) + M(hole / 2) * 0.7, M(yB[nbl - 1]) + M(hole / 2) * 0.7], [M(xR) + 2 * h, M(y0) - 5 * h], bN);
      ldr([M(tw / 2 + cp.bs * 0.25), M(yHi - 1)], [-M(tw / 2) - 3 * h, M(yHi) + 1.5 * h], `CONN. PL. ${I16(cp.bs)} x ${I16(cp.tp)}`, 2);
      put(i0, vk, 'CONNECTION DETAIL', [`INTERMEDIATE DIAPHRAGM TO CONNECTION PLATE, TYPICAL EACH END. ${bN}; EDGE DISTANCES NOT LESS THAN ${I16(em)}.`]); }); }

    // ---- B. section A-A (plan at mid-depth) ----
    if (on('B')) { const { m, vk } = mOf(4), i0 = D.mark(); DW().fills.scope(D, () => { const M = v => v * m, vL = 6, xR = out + 7, vw = cp.tp / 2, vd = vw + Xs.tw, vc = vw + Xs.tw / 2;
      D.line(ly.g, M(-tw / 2), M(-vL), M(-tw / 2), M(vL)); D.line(ly.g, M(tw / 2), M(-vL), M(tw / 2), M(vL)); brk(M(-tw / 2 - 1), M(-vL), M(tw / 2 + 1), M(-vL)); brk(M(-tw / 2 - 1), M(vL), M(tw / 2 + 1), M(vL));
      D.rect(ly.cp, M(tw / 2), M(-vw), M(xFree), M(vw)); D.pline(ly.x, [[M(xR), M(vw)], [M(g), M(vw)], [M(g), M(vd)], [M(xR), M(vd)]], false);
      const xF = g + (cpI && cpI.cB > 0 ? cpI.cL : 0), fLo = Xs.chS ? vw : vc - Xs.bf / 2, fHi = Xs.chS ? vw + Xs.bf : vc + Xs.bf / 2;   // a channel's flanges toe away from the connection plate (one side of its web)
      D.pline(ly.x, [[M(xR), M(fLo)], [M(xF), M(fLo)], [M(xF), M(fHi)], [M(xR), M(fHi)]], false); brk(M(xR), M(fLo - 1), M(xR), M(fHi + 1));
      [1, -1].forEach(sg => D.pline(ly.cp, [[M(tw / 2), M(sg * vw)], [M(tw / 2 + wcp), M(sg * vw)], [M(tw / 2), M(sg * (vw + wcp))]], true));
      lines.forEach(x => boltS([M(x), 0], [0, 1], -vw, vd, m)); D.line(ly.c, 0, M(-vL - 1), 0, M(vL + 1), D.ltype('CENTER'));
      const yD = M(fHi) + 3 * h, cB_ = chain([0, ...lines], yD, M(vd), 1, m); dH(ly.d, 0, M(g), Math.max(yD + 2.4 * h, cB_.edge + 1.6 * h), M(vd), I16(g));
      const xV = M(xR) + 3 * h; dV(ly.d, M(-vw), M(vw), xV, M(xR), `PL. ${I16(cp.tp)}`); dV(ly.d, M(vw), M(vd), xV + 7 * h, M(xR), `WEB ${I16(Xs.tw)}`);
      weld([M(tw / 2 + wcp / 2), M(-vw - wcp / 2)], [M(tw / 2) + 3 * h, M(-vL) - 2 * h], wcp, true, 'TYP.');
      ldr([M(tw / 2) * 0 - M(tw / 2), M(-vL + 1.5)], [-M(tw / 2) - 6 * h, M(-vL) + 2 * h], 'GIRDER WEB', 2); ldr([M(xR - 1.5), M(fHi)], [M(xR) + 1 * h, M(fHi) + 7 * h], 'DIAPHRAGM BOT. FL. (BEYOND)');
      put(i0, vk, { t: 'SECTION', bub: 'dia' }, [`CONNECTION PLATE FILLET WELDED TO THE GIRDER WEB BOTH SIDES, ${I16(wcp)}. BOLTS ASTM F3125 GR. A325 WITH ASTM A563 HEAVY HEX NUTS AND ONE ASTM F436 HARDENED WASHER UNDER THE TURNED ELEMENT (BOTH SHOWN).`]); }); }

    // ---- C. connection plate ----
    if (on('C')) { const { m, vk } = mOf(8), i0 = D.mark(); DW().fills.scope(D, () => { const M = v => v * m, yb = bf.t, yt = bf.t + Dm, c = cp.c, xa = tw / 2, xb = xFree;
      D.pline(ly.cp, [[M(xa), M(yb + c)], [M(xa + c), M(yb)], [M(xb), M(yb)], [M(xb), M(yt)], [M(xa + c), M(yt)], [M(xa), M(yt - c)]], true);
      D.rect(ly.g, M(-tw / 2), M(yb), M(tw / 2), M(yt)); D.rect(ly.g, M(-bf.b / 2), 0, M(bf.b / 2), M(yb)); D.rect(ly.g, M(-tf.b / 2), M(yt), M(tf.b / 2), M(yt + tf.t));   // DIAFL: each flange its full width, centered on the web (was: 2 in either side of the web and plate, both flanges alike)
      lines.forEach(x => yB.forEach(y => D.circle(ly.bo, M(x), M(y), M(hole / 2))));
      const xV = M(xb + 2) + 3 * h; dV(ly.d, M(yb), M(yt), xV + 9 * h, M(xb), `${I16(Dm)} (WEB)`); dV(ly.d, M(yb), M(yB[0]), xV, M(xb), I16(yB[0] - yb));
      if (nbl > 1) dV(ly.d, M(yB[0]), M(yB[nbl - 1]), xV, M(xb), `${nbl - 1} @ ${I16(sp)}`); dV(ly.d, M(yB[nbl - 1]), M(yt), xV, M(xb), I16(yt - yB[nbl - 1]));
      dH(ly.d, M(xa), M(xb), M(yt + tf.t) + 3 * h, M(yt), I16(cp.bs)); chain([0, ...lines], -3 * h, 0, -1, m);
      ldr([M(xa + c / 2), M(yt - c / 2)], [-M(tw / 2) - 5 * h, M(yt) - 4 * h], `CLIP ${I16(c)} x ${I16(c)}\nTYP.`, 2);
      weld([M(xa + c + 1), M(yt)], [M(xb) + 2 * h, M(yt + tf.t) + 7 * h], wcp, true, 'TOP & BOT. FL.'); weld([M(xa), M((yb + yt) / 2 + 6)], [-M(tw / 2) - 14 * h, Math.min(M((yb + yt) / 2) + 3 * h, M(yt) - 8.5 * h)], wcp, true, 'WEB');   // CAD-6: the web weld symbol at least 4.5 h below the CLIP note (a shallow web put them on one row)
      put(i0, vk, 'CONNECTION PLATE', [`PL. ${I16(cp.bs)} x ${I16(cp.tp)} x ${I16(Dm - 0)} LESS CLIPS, ONE EACH SIDE OF THE DIAPHRAGM AS SHOWN ON THE FRAMING PLAN. FILLET WELDED TO THE WEB (BOTH FACES; WELD ENDS ${I16(4 * tw)} MIN., ${I16(Math.min(6 * tw, 4))} MAX. FROM THE FLANGE-TO-WEB WELD, AASHTO LRFD 6.10.11.1.1) AND TO BOTH FLANGES, ${I16(wcp)} (CONNECTION PLATES ATTACHED TO BOTH FLANGES, AASHTO LRFD 6.6.1.3.1). HOLES ${I16(hole)} DIA. ${cp.src === 'ts' ? `TRANSVERSE STIFFENER TYPE ${cp.ts.k}.` : ''}`]); }); }

    // ---- D. bent plate at bearing (skewed end diaphragm) ----
    if (th > 0.05 && on('D')) { const { m, vk } = mOf(4), i0 = D.mark(); DW().fills.scope(D, () => { const M = v => v * m, t = cp.tp, r = 1.5 * t, a = 2, ts = cpE.tp, vs = ts / 2, xs1 = tw / 2 + cpE.bs, T = th * Math.PI / 180;
      const b2 = nle === 2 ? gl2 : 0, eL = ece + b2;   // SBSHT: both bolt lines of the end diaphragm (nle) in each leg, eL the line nearest the bend
      const xb = Math.min(eL + a, xs1 - 0.25), aS = xb - eL, xL = Math.max(tw / 2 + 0.75, ece - em), cxo = xb, cyo = vs + t + r, ang = A => [Math.cos(A), Math.sin(A)];
      D.line(ly.g, M(-tw / 2), M(-6), M(-tw / 2), M(10)); D.line(ly.g, M(tw / 2), M(-6), M(tw / 2), M(10)); brk(M(-tw / 2 - 1), M(-6), M(tw / 2 + 1), M(-6)); brk(M(-tw / 2 - 1), M(10), M(tw / 2 + 1), M(10));
      D.rect(ly.cp, M(tw / 2), M(-vs), M(xs1), M(vs)); D.line(ly.c, 0, M(-7), 0, M(11), D.ltype('CENTER'));
      const u2 = ang(T), n2 = [-Math.sin(T), Math.cos(T)], arcPt = (R, A) => [cxo + R * Math.cos(A), cyo + R * Math.sin(A)], A0 = -Math.PI / 2, A1 = -Math.PI / 2 + T;
      const pI0 = arcPt(r, A1), pO0 = arcPt(r + t, A1), L2 = a + b2 + em, end = (p, s) => [p[0] + u2[0] * s, p[1] + u2[1] * s];
      D.pline(ly.x, [[M(xL), M(vs + t)], [M(xb), M(vs + t)]], false); D.pline(ly.x, [[M(xL), M(vs)], [M(xb), M(vs)]], false); D.line(ly.x, M(xL), M(vs), M(xL), M(vs + t));
      D.arc(ly.x, M(cxo), M(cyo), M(r), A0 * 180 / Math.PI, A1 * 180 / Math.PI); D.arc(ly.x, M(cxo), M(cyo), M(r + t), A0 * 180 / Math.PI, A1 * 180 / Math.PI);
      const eI = end(pI0, L2), eO = end(pO0, L2); D.line(ly.x, M(pI0[0]), M(pI0[1]), M(eI[0]), M(eI[1])); D.line(ly.x, M(pO0[0]), M(pO0[1]), M(eO[0]), M(eO[1])); D.line(ly.x, M(eI[0]), M(eI[1]), M(eO[0]), M(eO[1]));
      // the diaphragm web on the inner face of leg 2, from 0.5 in past the bend
      const w0 = end(pI0, 0.5), wN = end(pI0, L2 + 6), dw = [n2[0] * Xe.tw, n2[1] * Xe.tw];
      D.pline(ly.x, [[M(wN[0]), M(wN[1])], [M(w0[0]), M(w0[1])], [M(w0[0] + dw[0]), M(w0[1] + dw[1])], [M(wN[0] + dw[0]), M(wN[1] + dw[1])]], false);
      brk(M(wN[0] - n2[0] * 1), M(wN[1] - n2[1] * 1), M(wN[0] + dw[0] + n2[0] * 1), M(wN[1] + dw[1] + n2[1] * 1));
      (b2 ? [ece, eL] : [ece]).forEach(x => boltS([M(x), 0], [0, 1], -vs, vs + t, m)); (b2 ? [a, a + b2] : [a]).forEach(s => { const pb = end(pO0, s); boltS([M(pb[0]), M(pb[1])], n2, 0, t + Xe.tw, m); });
      const yD = -M(vs) - 6 * h; const cE = DW().fit.chainFit(D, ly.d, (b2 ? [0, M(ece), M(eL), M(xb)] : [0, M(ece), M(xb)]).map(x => [x, -M(vs)]), yD, -1, { txt: (a, b, n, d) => n > 1 ? `${n}@${I16(d / m)}` : I16((b - a) / m) }); dH(ly.d, M(xL), M(ece), Math.min(yD - 2.4 * h, cE.edge - 1.6 * h), -M(vs), I16(ece - xL));   // CAD-6: the edge and bolt-to-bend dimensions as one chain, a text too wide for its run on a row below with a leader (two narrow texts beside their runs overlapped)
      D.arc(ly.d, M(xb), M(vs + t), M(L2 + 2), 0, th); D.text(ly.t, M(xb) + M(L2 + 2) + 0.5 * h, M(vs + t) + 0.4 * h, 0.8 * h, `${(+th).toFixed(1)}%%d (SKEW)`);
      ldr([M(cxo + (r + t / 2) * Math.cos((A0 + A1) / 2)), M(cyo + (r + t / 2) * Math.sin((A0 + A1) / 2))], [M(xb) + 3 * h, M(vs) - 4 * h], `BENT PL. ${I16(t)}, R = 1.5t = ${I16(r)} MIN. INSIDE`);
      ldr([M(tw / 2 + cpE.bs * 0.3), -M(vs)], [-M(tw / 2) - 3 * h, -M(vs) - 9 * h], `BEARING STIFF. ${I16(cpE.bs)} x ${I16(ts)}`, 2);
      ldr([M(wN[0] - u2[0] * 3), M(wN[1] - u2[1] * 3)], [M(wN[0]) + 2 * h, M(wN[1]) + 4 * h], `${Xe.nm_} END DIAPHRAGM WEB`);
      const wPl = (nbe - 1) * spe + 2 * em;
      put(i0, vk, 'BENT PLATE AT BEARING (PLAN)', [`BENT PL. ${I16(t)} x ${I16(wPl)}, BENT ${(+th).toFixed(1)} DEG. ON A ${I16(r)} MIN. INSIDE RADIUS (1.5t), COLD BENT; ${b2 ? `${2 * nbe} - ${I16(db)} DIA. H.S. BOLTS IN TWO LINES OF ${nbe} @ ${I16(spe)}, LINES ${I16(b2)} APART,` : `${nbe} - ${I16(db)} DIA. H.S. BOLTS @ ${I16(spe)}`} IN EACH LEG, ONE LEG TO THE BEARING STIFFENER (HOLES ${I16(hole)} DIA. IN THE STIFFENER), THE OTHER TO THE END DIAPHRAGM WEB; ${Math.abs(aS - a) < 1e-6 ? `${b2 ? 'NEAREST' : 'EACH'} BOLT LINE ${I16(a)} FROM THE BEND` : `NEAREST BOLT LINE ${I16(aS)} FROM THE BEND IN THE STIFFENER LEG, ${I16(a)} IN THE OTHER`}, ${I16(em)} MIN. TO THE PLATE'S EDGES.`]); }); }

    layout(yTop0, (V.B ? 14.75 : 31.75) * D.k);
  }
  function cf(D, C) {
    const GR = cfGroups(C.P); if (!GR) return DW().fills.scope(D, () => cfDetail(D, C, null));
    let yb = null; GR.filter((_, i) => C.cfg == null || i === C.cfg).forEach(g => { const i0 = D.mark(); DW().fills.scope(D, () => cfDetail(D, C, g)); if (yb != null) { const b = D.bbox(i0); D.move(i0, 0, yb - 16 * D.h - b[3]); } yb = D.bbox(i0)[1]; });   // SFIL: each detail filled in its own scope (its fills move with it); CAD-5: C.cfg (paper B), that group alone
  }
  function cfDetail(D, C, grp) {
    const iS = D.mark();   // DIADET: the start of this detail (its fills are inserted here)
    const G = C.G, CF = window.SBDCrossframes, I = CF.inputsOf(C.P, { bays: false }), E = CF.envOf(C.P), s0 = G.girders[grp ? grp.s.line : 0].segs[0], h = D.h;
    // SB-24 (2026-11-13; engineer decision SB-24): a diaphragm detail of a bay depth group is drawn with the group's own shape (crossframes.dia.grp; absent: dia.shape, as before)
    const p = grp ? { ...I.p, h: grp.h, dg: grp.dg, ...(CF.cfDiaOn(I.p) && CF.grpShape && CF.grpShape(I.p.dia, grp) !== I.p.dia.shape ? { dia: { ...I.p.dia, shape: CF.grpShape(I.p.dia, grp) } } : {}) } : I.p;
    const sfx = grp ? ` - BAYS ${grp.bays.map(j => `G${j + 1}-G${j + 2}`).join(', ')} (DEPTH OF G${grp.s.line + 1}, ${str(grp.s.label).toUpperCase()})` : '';   // SBXF2: the bays of this detail
    const ly = { g: D.layer('GRDR', 5), x: D.layer('XFRM', 3), cp: D.layer('GRDR-STIF', 30), bo: D.layer('BOLT', 2), d: D.layer('DIMS', 7), t: D.layer('ANNO-TEXT', 7), c: D.layer('CNTR', 8) }, cl = D.ltype('CENTER');
    const S = +p.S, hh = +p.h, tf = { b: s0.topB, t: s0.topT }, bf = { b: s0.botB, t: s0.botT }, Dm = s0.D, Dt = Dm + tf.t + bf.t, yb = (Dt - hh) / 2, yt = yb + hh, tw = s0.tw, cn = p.conn || {}, dB = +cn.d || 0.875, rb = (dB + (dB < 1 - 1e-9 ? 0.0625 : 0.125)) / 2;   // SBSHT: the standard hole drawn (Table 6.13.2.4.2-1; was d + 1/8)
   
    const cpts = (q, x0, sg, y0, y1) => [[x0 + sg * q.tw / 2, y0 + q.c], [x0 + sg * (q.tw / 2 + q.c), y0], [x0 + sg * (q.tw / 2 + q.bs), y0], [x0 + sg * (q.tw / 2 + q.bs), y1], [x0 + sg * (q.tw / 2 + q.c), y1], [x0 + sg * q.tw / 2, y1 - q.c]];   // GirderDetail cfCPpts
    const cp = CF.cfCP(p, false, E), cpD = { ...cp, tw }, cpN = `CONNECTION PLATES ${dIn(cp.bs)} x ${dIn(cp.tp)} WELDED TO WEB, CORNER CLIPS ${dIn(cp.c)}`, cpE = CF.cfCP(p, true, E), cpED = { ...cpE, tw };
    let R = null; try { R = CF.compute(p, E); if (R.errors && R.errors.length) R = null; } catch (e) { R = null; }
    /* MDSTY phase 5 (2026-12-10): each detail's title and scale under it, on one line for the two details (2 h under the lower of their
       bottoms), each detail's notes under its title; vT(tI, tE) after both details are drawn: [y under the intermediate title, y under the end title] */
    /* CAD-4 (2026-12-13): paper D (0.125 in text), where the two titles would meet, the bay list (sfx) out of each title onto lines under its
       scale, centered, wrapped to the distance between the details' centers less 2 h */
    const iV = D.mark(), vT = (tI, tE) => { const yB = Math.min(-2 * h, D.bbox(iV)[1]), hh = 1.3 * h, cI = S / 2, cE = ox + Se / 2, txW = DW().fit.txW;
      const mv = !!(D.th && sfx && tI.endsWith(sfx) && tE.endsWith(sfx) && cI + txW(tI, hh) / 2 + 2 * h > cE - txW(tE, hh) / 2);
      const one = (cx, t) => { let y = DW().vtitle(D, ly.t, cx, yB, mv ? t.slice(0, -sfx.length) : t, { hh: 1.3 }); if (!mv) return y; const w = cE - cI - 2 * h, hn = D.th(0.8 * h);
        const L = wrapLines(sfx.replace(/^ - /, ''), hn, w); y -= 0.6 * h; L.forEach((q, i) => D.text(ly.t, cx, y - i * 1.4 * hn, hn, q, 1)); return y - L.length * 1.4 * hn; };
      return [one(cI, tI), one(cE, tE)]; };
    [0, S].forEach(x => { D.rect(ly.g, x - bf.b / 2, 0, x + bf.b / 2, bf.t); D.rect(ly.g, x - tw / 2, bf.t, x + tw / 2, bf.t + Dm); D.rect(ly.g, x - tf.b / 2, bf.t + Dm, x + tf.b / 2, Dt);
      D.pline(ly.cp, cpts(cpD, x, x === 0 ? 1 : -1, bf.t, bf.t + Dm), true); D.line(ly.c, x, -2 * h, x, Dt + 2 * h, cl); });
    const dOn = CF.cfDiaOn(p), th = Math.max(...G.skews.map(v => Math.abs(v))), Se = S / Math.cos(th * Math.PI / 180), ox = S + tf.b + 30 * h;
    const skA = G.skews.map(v => Math.abs(v)), mix = skA.some(v => v !== th), thT = mix ? `DRAWN ALONG THE LARGEST SKEW, ${f2(th)} DEG.` : `ALONG ${f2(th)} DEG. SKEW`;
    const skN = mix ? `GIRDER SPACING ALONG SKEW AT EACH BEARING LINE: ${skA.map((v, k) => `${supName(k, skA.length)} ${dIn(S / Math.cos(v * Math.PI / 180))} (${f2(v)} DEG.)`).join('; ')}.` : '';
    /* SBELB (2026-12-04): paper B, the notes under each detail in lines no wider than the space to the next detail (W0) or 6.5 in (W1), one
       under the other (on paper B the first detail's note ran into the second's). MDSTY phase 3 (2026-12-10): paper D the same (its notes
       were one line each, the first detail's running into the second detail) */
    const W0 = ox - 3 * h, W1 = Math.max(Se + tf.b, 6.5 * D.k), nCol = (x, y, w, list) => { list.filter(Boolean).forEach(t => { y -= wtext(D, ly.t, x, y, h * 0.8, t, w) * (D.th ? 1.4 * D.th(0.8 * h) : 1.12 * h) + 0.28 * h; }); return y; };   // returns the next line's baseline (MDSTY phase 5)
    const gird = x => { D.rect(ly.g, ox + x - bf.b / 2, 0, ox + x + bf.b / 2, bf.t); D.rect(ly.g, ox + x - tw / 2, bf.t, ox + x + tw / 2, bf.t + Dm); D.rect(ly.g, ox + x - tf.b / 2, bf.t + Dm, ox + x + tf.b / 2, Dt); };
    if (dOn) {
      const q = p.dia, Xs = CF.cfDiaSec(q), g = CF.cfDiaGap(q), y0 = (Dt - Xs.d) / 2, y1 = y0 + Xs.d, ec = +q.ecc || 3.5, nbl = Math.max(2, Math.round(+q.nb || 2)), sp = +q.pitch || 3;
      const CPi = CF.diaCope(p, q, Xs), cpI = CPi && !CPi.bad ? CPi : null;   // SBCOPE: the coped ends drawn (square corners; the radius in the note)
      if (cpI) { const c = cpI.cL; D.pline(ly.x, CF.copePts(g, S - g, y0, y1, cpI), true); D.line(ly.x, g + (cpI.cB > 0 ? c : 0), y0 + Xs.tf, S - g - (cpI.cB > 0 ? c : 0), y0 + Xs.tf); D.line(ly.x, g + (cpI.cT > 0 ? c : 0), y1 - Xs.tf, S - g - (cpI.cT > 0 ? c : 0), y1 - Xs.tf); D.line(ly.c, 0, Dt / 2, S, Dt / 2, cl); }
      else { D.rect(ly.x, g, y0, S - g, y1); D.line(ly.x, g, y0 + Xs.tf, S - g, y0 + Xs.tf); D.line(ly.x, g, y1 - Xs.tf, S - g, y1 - Xs.tf); D.line(ly.c, 0, Dt / 2, S, Dt / 2, cl); }
      const nl = CF.cfDiaNl(q), gl = nl === 2 ? CF.cfDiaG(q) : 0, nle = CF.cfDiaNl(CF.cfDiaEnd(q));   // SB2L (2026-11-19): two vertical bolt lines, g apart, the first ec from the web
      (nl === 2 ? [ec, ec + gl, S - ec, S - ec - gl] : [ec, S - ec]).forEach(x => { for (let i = 0; i < nbl; i++) D.circle(ly.bo, x, Dt / 2 + (i - (nbl - 1) / 2) * sp, rb); });
      DW().fit.chainFit(D, ly.d, (nl === 2 ? [0, ec, ec + gl] : [0, ec]).map(x => [x, y0]), Math.min(y0, 0) - 3 * h, -1, { txt: (a, b, n, d) => n > 1 ? `${n}@${dIn(d)}` : dIn(b - a) });   // SB2L, SBSHT: the bolt lines as one chain below the girder
      D.text(ly.t, S / 2, Dt / 2 + 0.5 * h, h * 0.8, Xs.nm_, 1); D.dimH(ly.d, 0, S, Dt + 4 * h, Dt, 'GIRDER SPACING <>'); D.dimV(ly.d, y0, y1, S + tf.b / 2 + 4 * h, S, 'DIAPHRAGM <>'); { const xd = S + tf.b / 2 + 4 * h, s0 = D.fmt(y0);   // CAD-4: paper D, a gap shorter than its text: the text under the dimension (as detKit dV)
        if (D.th && y0 < DW().fit.txW(s0, h) + 0.6 * h) { D.dimV(ly.d, 0, y0, xd, S, ' '); D.text(ly.t, xd + 0.6 * h, -1.1 * h, 0.8 * h, s0); } else D.dimV(ly.d, 0, y0, xd, S); }
      const tI = `INTERMEDIATE DIAPHRAGM (${Xs.chS ? 'CHANNEL' : 'ROLLED W'})${sfx}`;
      const qe = CF.cfDiaEnd(q), Xe = CF.cfDiaSec(qe), ge = CF.cfDiaGap(qe), e0 = (Dt - Xe.d) / 2, e1 = e0 + Xe.d, ece = +qe.ecc || 3.5, nbe = Math.max(2, Math.round(+qe.nb || 2)), spe = +qe.pitch || 3, gl2 = nle === 2 ? CF.cfDiaG(qe) : 0;
      [0, Se].forEach(x => { gird(x); D.pline(ly.cp, cpts(cpED, ox + x, x ? -1 : 1, bf.t, bf.t + Dm), true); });
      const CPe = CF.diaCope(p, qe, Xe), cpE_ = CPe && !CPe.bad ? CPe : null;   // SBCOPE
      if (cpE_) { const c = cpE_.cL; D.pline(ly.x, CF.copePts(ox + ge, ox + Se - ge, e0, e1, cpE_), true); D.line(ly.x, ox + ge + (cpE_.cB > 0 ? c : 0), e0 + Xe.tf, ox + Se - ge - (cpE_.cB > 0 ? c : 0), e0 + Xe.tf); D.line(ly.x, ox + ge + (cpE_.cT > 0 ? c : 0), e1 - Xe.tf, ox + Se - ge - (cpE_.cT > 0 ? c : 0), e1 - Xe.tf); }
      else { D.rect(ly.x, ox + ge, e0, ox + Se - ge, e1); D.line(ly.x, ox + ge, e0 + Xe.tf, ox + Se - ge, e0 + Xe.tf); D.line(ly.x, ox + ge, e1 - Xe.tf, ox + Se - ge, e1 - Xe.tf); } D.line(ly.c, ox, Dt / 2, ox + Se, Dt / 2, cl);
      (nle === 2 ? [ece, ece + gl2, Se - ece, Se - ece - gl2] : [ece, Se - ece]).forEach(x => { for (let i = 0; i < nbe; i++) D.circle(ly.bo, ox + x, Dt / 2 + (i - (nbe - 1) / 2) * spe, rb); });
      D.text(ly.t, ox + Se / 2, Dt / 2 + 0.5 * h, h * 0.8, Xe.nm_, 1); D.dimV(ly.d, e0, e1, ox + Se + tf.b / 2 + 4 * h, ox + Se, 'DIAPHRAGM <>');
      D.dimH(ly.d, ox, ox + Se, Dt + 4 * h, Dt, 'ALONG SKEW <>'); const [yI, yE] = vT(tI, `END DIAPHRAGM AT BEARINGS (${Xe.chS ? 'CHANNEL' : 'ROLLED W'}, ${thT})${sfx}`);
      const eN = (`END DIAPHRAGM ${Xe.nm_} ASTM A709 GR. ${qe.gr || 50}; WEB BOLTED WITH ${nle === 2 ? `${2 * nbe} - ${dIn(+cn.d || 0.875)} DIA. H.S. BOLTS EACH END IN TWO LINES OF ${nbe} @ ${dIn(spe)}, LINES ${dIn(gl2)} APART, FIRST LINE ${dIn(ece)} FROM GIRDER WEB CL` : `${nbe} - ${dIn(+cn.d || 0.875)} DIA. H.S. BOLTS EACH END IN ONE ROW @ ${dIn(spe)}, ${dIn(ece)} FROM GIRDER WEB CL`}; CENTERED ON GIRDER DEPTH; ${cpE.src === 'bs' ? `BEARING STIFFENERS ${dIn(cpE.bs)} x ${dIn(cpE.tp)} SERVE AS CONNECTION PLATES, CORNER CLIPS ${dIn(cpE.c)} (SKEWED OR BENT PLATES PER DESIGN).` : `BEARING STIFFENERS SERVE AS CONNECTION PLATES (SKEWED OR BENT PLATES PER DESIGN; DRAWN AT ${dIn(cpE.bs)} x ${dIn(cpE.tp)}).`}`);
      const Fe = R ? CF.cfDiaFit(R, qe, cpE, bf.t, tf.t) : null, eC = Fe && Fe.bad.length ? `CHECK END DIAPHRAGM CONNECTION GEOMETRY: ${Fe.bad.join('; ')}.`.toUpperCase() : '';
      nCol(ox, yE - 0.66 * h, W1, [eN, eC, skN]);
      const dN = (`DIAPHRAGM ${Xs.nm_} ASTM A709 GR. ${q.gr || 50}; WEB BOLTED TO CONNECTION PLATE WITH ${nl === 2 ? `${2 * nbl} - ${dIn(+cn.d || 0.875)} DIA. H.S. BOLTS EACH END IN TWO LINES OF ${nbl} @ ${dIn(sp)}, LINES ${dIn(gl)} APART, FIRST LINE ${dIn(ec)} FROM GIRDER WEB CL` : `${nbl} - ${dIn(+cn.d || 0.875)} DIA. H.S. BOLTS EACH END IN ONE ROW @ ${dIn(sp)}, ${dIn(ec)} FROM GIRDER WEB CL`}; CENTERED ON GIRDER DEPTH; COPE FLANGES AS REQUIRED; ${cpN}; DIAPHRAGM END ${dIn(g)} FROM GIRDER WEB CL.${cpI ? ` COPED ENDS: TOP ${dIn(cpI.cT)}, BOTTOM ${dIn(cpI.cB)}, ${dIn(cpI.cL)} LONG, ${dIn(cpI.cR)} MIN. RADIUS AT RE-ENTRANT CORNERS, GRIND SMOOTH.` : ''}`);
      const Fi = R ? CF.cfDiaFit(R, q, cp, bf.t, tf.t) : null, dC = Fi && Fi.bad.length ? `CHECK CONNECTION GEOMETRY: ${Fi.bad.join('; ')}.`.toUpperCase() : '';
      nCol(0, yI - 0.66 * h, W0, [dN, dC]);
      const tsT = cp.src === 'ts' && cp.ts && E.ts && E.ts.types ? E.ts.types[cp.ts.k] : null, db = +cn.d || 0.875;   // DIADET: the enlarged connection views
      if (C.part === 'el' || (grp && cfGroups(C.P)[0] !== grp)) return;   // DIADET: the enlarged views once (under the first bay-depth group), not on paper B's first sheet
      const iD = D.mark();
      diaDet(D, { B: C.o && C.o.paper === 'B', only: C.only, i0: iV, ly, h, Dt, Dm, tw, bf, tf, cp, cpE, q, Xs, g, ec, nbl, sp, nl, gl, cpI, qe, Xe, ece, nbe, spe, nle, gl2, th, db, em: R ? R.emin : (CF.BOLTS && CF.BOLTS[String(db)] ? CF.BOLTS[String(db)].emin.cut : 1.125), wcp: tsT && +tsT.w > 0 ? +tsT.w : 0.25 });   // the plate's stiffener type weld; else 1/4 in, as the weld quantities table
      if (C.part === 'det') D.E.splice(iS, iD - iS);   // paper B's second sheet: the enlarged views alone
      return;
    }
    const memb = p.type === 'Kb' || p.type === 'K' ? [['top', [0, yt], [S, yt]], ['bot', [0, yb], [S, yb]], ['diag', [0, yt], [S / 2, yb]], ['diag', [S, yt], [S / 2, yb]]]
      : p.type === 'Kt' ? [['bot', [0, yb], [S, yb]], ['top', [0, yt], [S, yt]], ['diag', [0, yb], [S / 2, yt]], ['diag', [S, yb], [S / 2, yt]]] : [['bot', [0, yb], [S, yb]], ['top', [0, yt], [S, yt]], ['diag', [0, yb], [S, yt]], ['diag', [0, yt], [S, yb]]];
    // CADOV (2026-12-11): X frame (the two diagonals cross at mid-length): each diagonal's label at 0.3 (the first) and 0.7 (the second) of its
    // length instead of at the middle, where both labels sat on the crossing; K frames and chords at the middle as before
    const isXf = !/^K/.test(p.type); let nd = 0;
    memb.forEach(([k, a, b]) => { const tl = isXf && k === 'diag' ? (nd++ ? 0.7 : 0.3) : 0.5, mm = p.mem[k] || {}, L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], nv = [-u[1], u[0]], w = +mm.b1 || 4;
      const a2 = [a[0] + u[0] * (tw / 2 + 1.5), a[1] + u[1] * (tw / 2 + 1.5)], b2 = [b[0] - u[0] * (b[0] === S / 2 ? 0 : tw / 2 + 1.5), b[1] - u[1] * (b[0] === S / 2 ? 0 : tw / 2 + 1.5)];
      D.line(ly.c, a[0], a[1], b[0], b[1], cl); [0.5, -0.5].forEach(f => D.line(ly.x, a2[0] + nv[0] * w * f, a2[1] + nv[1] * w * f, b2[0] + nv[0] * w * f, b2[1] + nv[1] * w * f));
      const n = Math.max(1, +cn.n || 2); [a2].concat(b[0] === S / 2 ? [] : [b2]).forEach((q, e) => { const sgn = e ? -1 : 1; for (let i = 0; i < n; i++) D.circle(ly.bo, q[0] + sgn * u[0] * ((+cn.e || 1.5) + i * (+cn.s || 3)), q[1] + sgn * u[1] * ((+cn.e || 1.5) + i * (+cn.s || 3)), rb); });
      const mid = [a[0] + (b[0] - a[0]) * tl + nv[0] * (w / 2 + 1.2 * h), a[1] + (b[1] - a[1]) * tl + nv[1] * (w / 2 + 1.2 * h)], ang = Math.atan2(u[1], u[0]) * 180 / Math.PI; D.text(ly.t, mid[0], mid[1], h * 0.8, mm.sec || '', 1, ang > 90 || ang < -90 ? ang + 180 : ang); });
    D.dimH(ly.d, 0, S, Dt + 4 * h, Dt, 'GIRDER SPACING <>'); D.dimV(ly.d, yb, yt, S + tf.b / 2 + 4 * h, S, 'WORK PT. <>'); D.dimV(ly.d, 0, yb, S + tf.b / 2 + 4 * h, S);
    const tI = `INTERMEDIATE CROSS-FRAME (TYPE ${/^K/.test(p.type) ? 'K' : 'X'})${sfx}`;
    [0, Se].forEach(x => { gird(x); D.rect(ly.cp, ox + x + (x ? -1 : 1) * (tw / 2), bf.t, ox + x + (x ? -1 : 1) * (tw / 2 + 0.75), bf.t + Dm); });
    [[[0, yt], [Se, yt]], [[0, yb], [Se, yb]], [[0, yb], [Se, yt]], [[0, yt], [Se, yb]]].forEach(([a, b]) => D.line(ly.x, ox + a[0], a[1], ox + b[0], b[1]));
    D.dimH(ly.d, ox, ox + Se, Dt + 4 * h, Dt, 'ALONG SKEW <>'); const [yI, yE] = vT(tI, `END CROSS-FRAME AT BEARINGS (${thT})${sfx}`);
    nCol(ox, yE - 0.66 * h, W1, ['MEMBERS PER THE CROSS-FRAME DESIGN; BEARING STIFFENERS SERVE AS CONNECTION PLATES (SKEWED OR BENT PLATES PER DESIGN).', skN]);
    const n = Math.max(1, +cn.n || 2), sp = +cn.s || 3, e0 = +cn.e || 1.5, Lc = e0 * 2 + (n - 1) * sp + 4, mm = p.mem.diag || {};
    // MDSTY phase 5: under the intermediate detail its title and scale, the member note, then the typical connection (its label under the note)
    const mN = `MEMBERS ASTM A709 GR. ${p.gA}; ${cn.n || 2} - ${dIn(+cn.d || 0.875)} DIA. H.S. BOLTS EACH END @ ${dIn(+cn.s || 3)}, EDGE ${dIn(+cn.e || 1.5)}; ${cpN}.`;
    const yN = nCol(0, yI - 0.66 * h, W0, [mN]), cx = 0, cy = Math.min(-18 * h, yN + 0.8 * h - 0.6 * h - (Lc / 2 + 3 + 4 * h + 0.9 * h));
    D.rect(ly.cp, cx, cy - Lc / 2 - 3, cx + 0.625, cy + Lc / 2 + 3); D.rect(ly.x, cx + 0.625, cy - (+mm.b1 || 4) / 2, cx + 0.625 + Lc + 6, cy + (+mm.b1 || 4) / 2);
    const bx = [...Array(n)].map((_, i) => cx + 0.625 + e0 + i * sp); bx.forEach(x => D.circle(ly.bo, x, cy, rb));
    DW().fit.chainFit(D, ly.d, [cx + 0.625, ...bx].map(x => [x, cy - (+mm.b1 || 4) / 2]), cy - (+mm.b1 || 4) / 2 - 3 * h, -1, {});   // CAD-6: under the member; a text wider than its run (edge 1 1/2", spacing 3" at the sheet's scale) on a row below with a leader (was chainH: the texts over each other)
    D.text(ly.t, cx, cy + Lc / 2 + 3 + 4 * h, h * 1.1, 'TYPICAL CONNECTION (MEMBER TO CONNECTION PLATE)'); D.text(ly.t, cx + Lc + 10, cy - 0.4 * h, h * 0.8, `${mm.sec || ''}: ${n} - ${dIn(+cn.d || 0.875)} DIA. H.S. BOLTS @ ${dIn(sp)}, EDGE ${dIn(e0)}${+cn.tg ? `; GUSSET ${dIn(+cn.tg)}` : ''}`);
  }

  /* ---------- transverse stiffeners and connection plates (dxfTS) ---------- */
  function ts(D, C) {
    const G = C.G, h = D.h, ly = { g: D.layer('GRDR', 5), st: D.layer('GRDR-STIF', 30), d: D.layer('DIMS', 7), t: D.layer('ANNO-TEXT', 7), c: D.layer('CNTR', 8) }, cl = D.ltype('CENTER'), T = ((G.stf || {}).transverse || {}).types || {};
    let x0 = 0;
    const loc = role => { for (const g of G.girders) { const xs = role === 'cp' ? g.cps.map(q => q.s) : g.stiff; if (xs.length) return DW().segAt(g.segs, xs[0]); } return null; };
    Object.entries(T).forEach(([ty, t]) => { const s = loc(t.role); if (!s || !(+t.bt > 0)) return; const iT = D.mark();
      const Dm = s.D, tw = s.tw, bfc = s.topB, tfc = s.topT, bft = s.botB, tft = s.botT, c = +t.c || 1, gp = t.role === 'cp' ? 0 : (+t.gap || 4 * tw), yw0 = tft, yw1 = tft + Dm, bt = +t.bt, two = String(t.sides) === '2';
      D.rect(ly.g, x0 - bft / 2, 0, x0 + bft / 2, tft); D.rect(ly.g, x0 - tw / 2, yw0, x0 + tw / 2, yw1); D.rect(ly.g, x0 - bfc / 2, yw1, x0 + bfc / 2, yw1 + tfc);
      (two ? [-1, 1] : [1]).forEach(sg => { const xi = x0 + sg * tw / 2, xo = x0 + sg * (tw / 2 + bt); D.pline(ly.st, [[xi, yw0 + gp + (gp ? 0 : c)], [gp ? xi : xi + sg * c, yw0 + gp], [xo, yw0 + gp], [xo, yw1], [xi + sg * c, yw1], [xi, yw1 - c]], true); });
      D.line(ly.c, x0, -2 * h, x0, yw1 + tfc + 2 * h, cl); weld(D, ly.t, x0 + tw / 2, yw0 + Dm * 0.6, dIn(+t.w || 0.3125), true, 'fillet', two ? 'EACH PL.' : 'TYP.', 1, C.o.set && D.th ? { edge: x0 + tw / 2 + bt } : null);   // SBSHT: both faces of each plate (was: both sides only with plates on both sides of the web)
      D.dimH(ly.d, x0 + tw / 2, x0 + tw / 2 + bt, yw1 + tfc + 3 * h, yw1, 'b = <>'); if (gp > 0) D.dimV(ly.d, yw0, yw0 + gp, x0 + tw / 2 + bt + 3 * h, x0 + tw / 2 + bt, 'GAP <>');
      D.dimV(ly.d, yw0, yw1, x0 - bfc / 2 - 3 * h, x0 - tw / 2, 'D = <>');
      const pn = `PL. ${dIn(bt)} x ${dIn(+t.tp)}, ${two ? 'BOTH SIDES' : 'ONE SIDE'}; ${dIn(+t.w || 0.3125)} FILLET WELDS TO THE WEB, BOTH FACES, WELD ENDS ${dIn(4 * tw)} MIN., ${dIn(Math.min(6 * tw, 4))} MAX. FROM THE FLANGE-TO-WEB WELD (AASHTO LRFD 6.10.11.1.1; WELD QUANTITIES: CLIP TO CLIP); ${t.role === 'cp' ? 'FILLET WELDED TO BOTH FLANGES' : 'TIGHT FIT TO COMP. FLANGE'}, CLIP ${dIn(c)} CORNERS`, nh = D.th ? D.th(0.8 * h) : 0.8 * h;
      const PN = wrapLines(pn, nh, Math.max(bfc, bft) + 2 * bt + 34 * h);   // CAD-5: paper B, in lines no wider than the detail's share of the row (upwards)
      PN.forEach((q, i) => D.text(ly.t, x0 - bfc / 2, yw1 + tfc + 5.8 * h + (PN.length - 1 - i) * 1.3 * nh, h * 0.8, q));
      DW().vtitle(D, ly.t, x0, D.bbox(iT)[1], `${t.role === 'cp' ? 'CONNECTION PLATE' : 'TRANSVERSE STIFFENER'} TYPE ${ty}`, { hh: 1.3 });   // MDSTY phase 5 (2026-12-10): under the detail
      x0 += Math.max(bfc, bft) + 2 * bt + 40 * h; });
  }

  /* ---------- shear studs (dxfSC) ---------- */
  function studZones(C) { const P = C.P; if (P.studs && P.studs.zones && P.studs.zones.length) return { z: P.studs.zones, src: 'FATIGUE & STUDS INPUT TAB' };
    // SBLINE: no pitch entered: each girder line's own design pitch (its own fatigue shear); lines of the same zones together: grp [{ z, gs }]
    const grp = []; (C.RS ? C.G.girders : []).forEach(g => { const F = (resOf(C, g) || {}).fat, z = F && F.SR && F.SR.zones; if (!z || !z.length) return;
      const key = z.map(q => [q.x1, q.x2, q.nr, q.p].join()).join('|'), b = grp.find(q => q.key === key); if (b) b.gs.push(g); else grp.push({ key, z, gs: [g] }); });
    return grp.length ? { z: grp[0].z, grp, src: grp.length > 1 ? 'FATIGUE & STUDS TAB, EACH GIRDER WITH ITS OWN FATIGUE SHEAR' : `FATIGUE & STUDS TAB, ${labsOf(grp[0].gs)}` } : null; }
  function sc(D, C) {
    const G = C.G, h = D.h, ly = { g: D.layer('GRDR', 5), s: D.layer('STUD', 2), dk: D.layer('DECK', 7), d: D.layer('DIMS', 7), t: D.layer('ANNO-TEXT', 7), tb: D.layer('TABL', 7) }, Z = studZones(C), s0 = G.girders[Math.min(1, G.nb - 1)].segs[0];
    const z0 = Z.z[0] || { nr: 3, p: 12 }, bt = s0.topB, tt = s0.topT, d = +((C.P.studs || {}).d) || 0.875, hs = +((C.P.studs || {}).h) || 6, n = +z0.nr || 3, dk = { ts: Math.max(G.deck.tdeck || 0, G.deck.ts), hh: G.deck.haunch };   // SBSHT: the total deck thickness, as the typical section
    const iSc = D.mark(); D.rect(ly.g, -bt / 2, -tt, bt / 2, 0); D.rect(ly.g, -s0.tw / 2, -tt - 8, s0.tw / 2, -tt); D.rect(ly.dk, -bt / 2 - 12, dk.hh, bt / 2 + 12, dk.hh + dk.ts); D.line(ly.dk, -bt / 2, 0, -bt / 2, dk.hh); D.line(ly.dk, bt / 2, 0, bt / 2, dk.hh);
    if (dk.hh > 0) DW().fills.poly(D, ly.dk, [[-bt / 2, 0], [bt / 2, 0], [bt / 2, dk.hh], [-bt / 2, dk.hh]]);   // SFIL: the haunch
    const sp = n > 1 ? Math.min(4 * d * 1.5, (bt - 2 * 1.5) / (n - 1)) : 0, xs = [...Array(n)].map((_, i) => (i - (n - 1) / 2) * sp);
    xs.forEach(x => { D.rect(ly.s, x - d / 2, 0, x + d / 2, hs - 0.375); D.rect(ly.s, x - d * 0.8, hs - 0.375, x + d * 0.8, hs); });
    if (n > 1) D.chainH(ly.d, [-bt / 2, ...xs, bt / 2], -tt - 3 * h, -tt); D.dimV(ly.d, 0, hs, bt / 2 + 12 + 3 * h, xs[xs.length - 1], 'STUD <>'); D.dimV(ly.d, dk.hh, dk.hh + dk.ts, -bt / 2 - 12 - 3 * h, -bt / 2 - 12, dk.ts > G.deck.ts + 1e-9 ? 'DECK <> TOTAL' : 'DECK <>');
    DW().vtitle(D, ly.t, 0, D.bbox(iSc)[1], 'SHEAR CONNECTOR DETAIL', { hh: 1.3 }); D.text(ly.t, -bt / 2 - 12, dk.hh + dk.ts + 3.4 * h, h * 0.8, `${dIn(d)} DIA. x ${dIn(hs)} HEADED STUDS; ${n} PER ROW SHOWN; SEE PITCH TABLE${C.tabRef && sheetNo(C, C.tabRef) ? `, ${sheetNo(C, C.tabRef)}` : ''}`);
    const q = scTab(C); if (!C.noTable) DW().table(D, ly.tb, bt / 2 + 12 + 10 * h, dk.hh + dk.ts + 5 * h, q.cols, q.rows, q.title);   // SBELB: C.noTable (paper B), the table on the sheets after
  }
  /* the stud pitch table { cols, rows, title } (SBELB, 2026-12-04: moved here unchanged from sc) */
  function scTab(C) { const Z = studZones(C), many = !!(Z.grp && Z.grp.length > 1);
    return { cols: [...(many ? ['GIRDERS'] : []), 'ZONE', 'FROM (FT)', 'TO (FT)', 'STUDS/ROW', 'PITCH', 'STUDS'], rows: (many ? Z.grp : [{ z: Z.z, gs: [] }]).flatMap(q => q.z.map((z, i) => [...(many ? [labsOf(q.gs)] : []), str(z.name || `ZONE ${i + 1}`).toUpperCase(), f2(+z.x1), f2(+z.x2), String(z.nr), dIn(+z.p), String(Math.floor((+z.x2 - +z.x1) * 12 / +z.p + 1) * +z.nr)])),
      title: `STUD PITCH ZONES (PER GIRDER; STATIONS ALONG THE CENTERLINE SPANS; ${Z.src})` }; }

  /* ---------- standard details (dxfStd) ---------- */
  function std(D, C) {
    const G = C.G, h = D.h, s0 = G.girders[0].segs[0], ly = { p: D.layer('GRDR-PLAT', 4), g: D.layer('GRDR', 5), d: D.layer('DIMS', 7), t: D.layer('ANNO-TEXT', 7), tb: D.layer('TABL', 7), bo: D.layer('BOLT', 2), c: D.layer('CNTR', 8) };
    // SBELB (2026-12-04): paper B, the details in rows as wide as its drawing area (14.75 in; they were in rows 30 in wide, paper D's)
    const db = +(((C.P.splices || {}).bolts || {}).d) || 0.875, tw = s0.tw, sd = +((C.P.studs || {}).d) || 0.875, shh = +((C.P.studs || {}).h) || 6, Wmax = (isB(C) ? PAPER.B[0] - 2.25 : 30) * D.k, NT = DW().notes, BW = DW().bwName(G); let cx = 0, cy = 0, rowH = 0;
    // SBELB: C.part (paper B, two sheets): 'a' details 1 to 5, 'b' details 6 to 9 and the staging notes
    let nD = 0, T = null; const atG = fn => { nD++; if (C.det != null && nD !== C.det) return; if (C.part && (C.part === 'a') !== (nD <= 5)) return; const i0 = D.mark(); fn(); if (T) { const c = D.bbox(i0), yr = c[3] + 0.8 * h; if (T[1]) D.text(ly.t, c[0], yr, h * 0.75, T[1]); D.text(ly.t, c[0], T[1] ? yr + 1.6 * h : yr, h * 1.2, T[0]); T = null; } const b = D.bbox(i0), w = b[2] - b[0], hh2 = b[3] - b[1]; if (cx > 0 && cx + w > Wmax) { cx = 0; cy -= rowH + 4 * h; rowH = 0; } D.move(i0, cx - b[0], cy - b[3]); cx += w + 6 * h; rowH = Math.max(rowH, hh2); };
    /* CAD-6 (2026-12-13): each detail's title (and its reference 1.6 h under it) over the detail, from the left of what the detail drew, its
       reference 0.8 h over the top (was: at the detail's origin, across the drawings of details 2 to 8) */
    const title = (s, n) => { T = [`${nD}. ${s}`, n]; }, hasTr = G.girders.some(g => g.segs.some((s, i) => i && ['topB', 'topT', 'botB', 'botT'].some(k => Math.abs(s[k] - g.segs[i - 1][k]) > 1e-9)));
    atG(() => { title('BOLT HOLES AND EDGE DISTANCES', 'AASHTO LRFD 6.13.2.6, TABLE 6.13.2.4.2-1'); const E = { 0.625: 0.875, 0.75: 1, 0.875: 1.125, 1: 1.25, 1.125: 1.5, 1.25: 1.625, 1.375: 1.75 };
      DW().table(D, ly.tb, 0, -4 * h, ['BOLT DIA.', 'STD. HOLE', 'MIN. EDGE', 'MIN. SPACING (3d)'], Object.entries(E).sort((a, b) => a[0] - b[0]).map(([d, e]) => [dIn(+d) + (Math.abs(+d - db) < 1e-6 ? ' (THIS DESIGN)' : ''), dIn(+d + (+d < 1 - 1e-9 ? 0.0625 : 0.125)), dIn(e), dIn(3 * +d)]), ''); });
    atG(() => { title('STIFFENER CLIP AND WELD TERMINATION', 'AASHTO LRFD 6.10.11.1.1'); const Dv = 20, c = 1.5 * tw + 1;
      D.rect(ly.g, -8, -1.25, 8, 0); D.rect(ly.g, -tw / 2, 0, tw / 2, Dv); D.pline(ly.p, [[tw / 2, c], [tw / 2 + c, 0], [tw / 2 + 6, 0], [tw / 2 + 6, Dv], [tw / 2, Dv]], false);
      const e1 = Math.min(6 * tw, 4); const v = (y, x, t) => { D.dimV(ly.d, 0, y, x, tw / 2, ' '); D.text(ly.t, x + 0.6 * h, y / 2 - 0.4 * h, 0.8 * h, t); }, t1 = `4tw = ${dIn(4 * tw)} MIN.`, x1 = tw / 2 + 8; v(4 * tw, x1, t1); v(e1, x1 + 2 * h + DW().fit.txW(t1, D.th ? D.th(0.8 * h) : 0.8 * h), `${dIn(e1)} MAX.`);
      NT(D, ly.t, -8, -4 * h, '', ['INTERMEDIATE STIFFENERS AND CONNECTION PLATES (BEARING STIFFENERS: SEE THEIR DETAILS): WEB-TO-STIFFENER WELD STOPS BETWEEN 4tw AND THE LESSER OF 6tw AND 4 IN. FROM THE FLANGE-TO-WEB WELD TOE (TENSION FLANGE).'], 46); });
    atG(() => { title('CONNECTION PLATE AT TENSION FLANGE', 'AASHTO LRFD 6.6.1.3.1'); D.rect(ly.g, -8, -1.25, 8, 0); D.rect(ly.g, -tw / 2, 0, tw / 2, 20); D.rect(ly.p, tw / 2, 0, tw / 2 + 6, 20);
      NT(D, ly.t, -8, -4 * h, '', ['CONNECTION PLATES FILLET WELDED TO BOTH FLANGES (SEE THE CONNECTION PLATE DETAILS): THE ATTACHMENT TO THE FLANGES RESISTS 20 KIPS LATERAL FORCE (STRAIGHT, NONSKEWED BRIDGES) OR PER REFINED ANALYSIS.'], 46); });
    atG(() => { title('SHEAR STUDS', 'AASHTO LRFD 6.10.10.1'); const bf = s0.topB, n = 3, s = 4 * sd; D.rect(ly.g, -bf / 2, -1, bf / 2, 0); [...Array(n)].forEach((_, i) => { const x = (i - 1) * s; D.rect(ly.p, x - sd / 2, 0, x + sd / 2, shh); });
      D.dimH(ly.d, -s, 0, shh + 2 * h, shh, `4d = ${dIn(4 * sd)} MIN.`); D.dimH(ly.d, s + sd / 2, bf / 2, -3 * h, 0, '1" MIN. CLEAR');
      const sn = `${dIn(sd)} DIA. x ${dIn(shh)} STUDS: PITCH NOT LESS THAN 6d = ${dIn(6 * sd)}; MAXIMUM PITCH PER 6.10.10.1.2; PENETRATE 2 IN. MIN. INTO THE DECK; HEIGHT-TO-DIAMETER 4 MIN.`;
      if (isB(C) || C.det) NT(D, ly.t, -bf / 2, -5 * h, '', [sn], 46); else D.text(ly.t, -bf / 2, -6 * h, h * 0.75, sn); });   // CAD-5: paper B, wrapped as the other details' notes (46 characters)
    // SBSHT: numbered as drawn; the flange transition and splice filler details only where the bridge has them
    if (hasTr) atG(() => { title('FLANGE TRANSITIONS', 'AASHTO/AWS D1.5'); D.pline(ly.p, [[-20, -0.6], [0, -0.6], [2.5, -1], [20, -1], [20, 1], [2.5, 1], [0, 0.6], [-20, 0.6]], true);
      D.pline(ly.p, [[-20, -14], [0, -14], [10, -16], [20, -16], [20, -4], [10, -4], [0, -6], [-20, -6]], true);
      NT(D, ly.t, -20, -20, '', ['THICKNESS AND WIDTH TRANSITIONS: 1 IN 2.5 MAX. SLOPE; CJP GROOVE WELD GROUND FLUSH AND SMOOTH IN THE DIRECTION OF STRESS; TRANSITION ON THE THICKER PLATE.'], 46); });
    if (G.splices.length) atG(() => { title('SPLICE FILLER PLATES', 'AASHTO LRFD 6.13.6.1.5'); D.rect(ly.g, -20, 0, -0.25, 1); D.rect(ly.g, 0.25, 0, 20, 1.5); D.rect(ly.p, -12, 1, -0.25, 1.5); D.rect(ly.p, -12, 1.5, 12, 2.1);
      NT(D, ly.t, -20, -3 * h, '', ['FILLERS 1/4 IN. OR MORE: BOLT SHEAR REDUCED BY R = (1 + g)/(1 + 2g), OR FILLERS DEVELOPED. FILLERS NOT MORE THAN TWO PLIES. SAME MATERIAL AS THE FLANGE.'], 46); });
    atG(() => { title('CAMBER MEASUREMENT', ''); D.pline(ly.g, [...Array(21)].map((_, i) => [i * 3, Math.sin(i / 20 * Math.PI) * 6]), false); D.line(ly.c, 0, 0, 60, 0, D.ltype('CENTER')); D.dimV(ly.d, 0, 6, 30, 30, 'CAMBER');
      NT(D, ly.t, 0, -4 * h, '', ['CAMBER MEASURED FROM THE CHORD BETWEEN BEARINGS WITH THE GIRDER IN THE NO-LOAD CONDITION (WEB VERTICAL, NOT SUPPORTED BETWEEN BEARINGS). TABULATED CAMBER PLUS VERTICAL PROFILE.'], 46); });
    atG(() => { title('BEARING STIFFENERS AT SKEWED SUPPORTS', 'OPTIONS'); D.rect(ly.g, -20, -0.28, 20, 0.28); D.rect(ly.p, -0.4, 0.28, 0.4, 7); D.rect(ly.p, -0.4, -7, 0.4, -0.28);
      const a = Math.max(...G.skews.map(Math.abs)) * Math.PI / 180; D.line(ly.c, -10 * Math.sin(a), -10 * Math.cos(a), 10 * Math.sin(a), 10 * Math.cos(a), D.ltype('CENTER'));
      NT(D, ly.t, -20, -10, '', [`A: NORMAL TO THE WEB (SHOWN), PREFERRED WHERE THE SKEW IS 20 DEG. OR LESS. B: PARALLEL TO THE BEARING LINE FOR LARGER SKEWS (THIS BRIDGE ${f2(a * 180 / Math.PI)} DEG.).`], 46); });
    // LDRO (2026-12-02): the three symbols 6 h lower (were at 0, -8 h, -16 h): the first leader ran from the title's baseline up through the title
    atG(() => { title('WELD SYMBOLS', 'AWS A2.4'); weld(D, ly.t, 0, -6 * h, '5/16', false, 'fillet', 'FILLET, ARROW SIDE'); weld(D, ly.t, 0, -14 * h, '5/16', true, 'fillet', 'FILLET, BOTH SIDES'); weld(D, ly.t, 0, -22 * h, '', false, 'cjp', 'CJP GROOVE'); });
    if (C.part === 'a' || C.det) return nD;   // SBSET: C.det, that detail alone (0: the staging notes alone); returns the number of details
    const i0 = D.mark(); NT(D, ly.t, 0, 0, 'CONSTRUCTION STAGING NOTES (TYPICAL; VERIFY FOR THE PROJECT)', [`ERECT GIRDERS IN PAIRS WITH ${BW}S INSTALLED BEFORE RELEASE${G.splices.length ? '; COMPLETE FIELD SPLICES TO FULL TENSION BEFORE PLACING DECK FORMS' : ''}.`,
      `DO NOT REMOVE ${BW}S OR TEMPORARY BRACING UNTIL THE DECK HAS REACHED 75 PERCENT OF f'c.`, 'PLACE THE DECK IN THE SEQUENCE SHOWN ON THE PLANS (POSITIVE MOMENT REGIONS FIRST); GIRDERS ACT NONCOMPOSITE UNTIL THE DECK CURES.',
      'OVERHANG BRACKETS BY THE CONTRACTOR, DESIGNED FOR THE LOADS ON THE DECK OVERHANG SHEET; CHECK EXTERIOR GIRDER ROTATION.'], 110);
    const b = D.bbox(i0); D.move(i0, -b[0], cy - rowH - 5 * h - b[3]); return nD;
  }

  /* ---------- flange transitions (dxfWT): one detail per distinct transition, its locations listed ---------- */
  function trGroups(C) { const grp = {};
    C.RS.pgs.forEach(pg => { const w = C.RS.pg[pg].wt; if (!w) return; const ln = linesOf(C.G, pg).join(', ');
      w.R.tr.forEach(r => { const key = [r.fl, r.b1, r.t1, r.b2, r.t2, r.Lt, r.Lw, r.ground].join('|'); (grp[key] = grp[key] || { r, locs: [] }).locs.push(`${ln}: ${r.name}`); }); });
    return Object.values(grp); }
  function wt(D, C) {
    const h = D.h, ly = { p: D.layer('GRDR-PLAT', 4), w: D.layer('WELD', 1), d: D.layer('DIMS', 7), t: D.layer('ANNO-TEXT', 7), c: D.layer('CNTR', 8) }, cl = D.ltype('CENTER');
    let gx = 0, gy = 0, rowH = 0, col = 0; const WB = (PAPER.B[0] - 2.25) * D.k;
    trGroups(C).forEach(({ r, locs }) => { const i0 = D.mark(), b1 = +r.b1, b2 = +r.b2, t1 = +r.t1, t2 = +r.t2, Lt = +r.Lt || 2.5 * Math.abs(t2 - t1), Lw = r.wType === 'taper' ? (+r.Lw || 2.5 * Math.abs(b2 - b1) / 2) : 0, L0 = 24;
      D.pline(ly.p, [[-L0, -t1 / 2], [0, -t1 / 2], [Lt, -t2 / 2], [Lt + L0, -t2 / 2], [Lt + L0, t2 / 2], [Lt, t2 / 2], [0, t1 / 2], [-L0, t1 / 2]], true);
      D.line(ly.w, -0.01, -t1 / 2 - 1, -0.01, t1 / 2 + 1); weld(D, ly.t, 0, t1 / 2, '', true, 'cjp', r.ground === 'no' ? 'CJP' : 'CJP, GRIND FLUSH', -1);
      D.dimH(ly.d, 0, Lt, t2 / 2 + 3 * h, t2 / 2, 'TAPER <>'); D.dimV(ly.d, -t1 / 2, t1 / 2, -L0 - 3 * h, -L0, `${dIn(t1)}`); D.dimV(ly.d, -t2 / 2, t2 / 2, Lt + L0 + 3 * h, Lt + L0, `${dIn(t2)}`);
      const yp = -t2 / 2 - 8 * h - Math.max(b1, b2) / 2;
      if (Lw > 0) { D.pline(ly.p, [[-L0, yp - b1 / 2], [0, yp - b1 / 2], [Lw, yp - b2 / 2], [Lw + L0, yp - b2 / 2], [Lw + L0, yp + b2 / 2], [Lw, yp + b2 / 2], [0, yp + b1 / 2], [-L0, yp + b1 / 2]], true);
        D.dimH(ly.d, 0, Lw, yp - Math.max(b1, b2) / 2 - 3 * h, yp - b1 / 2, 'WIDTH TAPER <>'); D.dimV(ly.d, yp - b1 / 2, yp + b1 / 2, -L0 - 3 * h, -L0); D.dimV(ly.d, yp - b2 / 2, yp + b2 / 2, Lw + L0 + 3 * h, Lw + L0); }
      D.line(ly.c, -L0 - 2 * h, 0, Lt + L0 + 2 * h, 0, cl);
      // SBELB (2026-12-04): paper B, the weld note in lines 6 in wide (it was 7.9 in: two details did not fit side by side), the title raised by the added lines
      const wN = `CJP GROOVE WELD, ${r.ground === 'no' ? 'AS WELDED' : 'GROUND FLUSH, SMOOTH IN DIRECTION OF STRESS'}; 1:2.5 MAX. SLOPE. ${dIn(b1)} x ${dIn(t1)} TO ${dIn(b2)} x ${dIn(t2)} (WELDS TAB)`;
      const wL = isB(C) ? wrapLines(wN, D.th ? D.th(h * 0.8) : h * 0.8, 6 * D.k) : D.th ? wrapLines(wN, D.th(h * 0.8), 9 * D.k) : [wN], up = (wL.length - 1) * 1.2 * h;   // CAD-4: paper D, 9 in lines (0.125 in text)
      // MDSTY phase 5 (2026-12-10): the title and its scale under the detail, the locations under them (before: the title over the weld note)
      const yTi = DW().vtitle(D, ly.t, Lt / 2, D.bbox(i0)[1], `${r.fl === 'top' ? 'TOP' : 'BOTTOM'} FLANGE TRANSITION (${locs.length} LOCATION${locs.length > 1 ? 'S' : ''})`, { hh: 1.3 });
      DW().notes(D, ly.t, -L0, Math.min(Lw > 0 ? yp - Math.max(b1, b2) / 2 - 6 * h : -Math.max(t1, t2) / 2 - 5 * h, yTi - 1.6 * h), 'LOCATIONS', locs.map(q => str(q).toUpperCase()), 60);
      wL.forEach((q, i) => D.text(ly.t, -L0, t2 / 2 + 5.4 * h + up - i * 1.2 * h, h * 0.8, q));
      const bb = D.bbox(i0);
      if ((isB(C) || D.th) && gx > 0 && gx + bb[2] - bb[0] > (isB(C) ? WB : 31.75 * D.k)) { col = 0; gx = 0; gy -= rowH + 8 * h; rowH = 0; }   // SBELB: paper B, a new row where the detail would pass the drawing area's width (CAD-4: paper D too, 31.75 in)
      D.move(i0, gx - bb[0], gy - bb[3]); rowH = Math.max(rowH, bb[3] - bb[1]); gx += (bb[2] - bb[0]) + 8 * h;
      if (++col === 3) { col = 0; gx = 0; gy -= rowH + 8 * h; rowH = 0; } });
  }

  /* ---------- SBTXT (2026-11-11, engineer): paper B, the framing plan and the typical section on numbered sheets ----------
     On paper B (17 x 11 in) the framing plan with its two tables and the typical section with its notes and two quantity tables did not
     fit the drawing area at any plot scale (they fell to 1" = 100'-0", the last of the list, text over the drawing): their tables and notes
     are text, the same size on paper at every scale. On B each is split, as the SubLoads app splits crowded sheets: sheet "(1 OF n)" the
     drawing alone, at the smallest plot scale of the list at which it fits (as every sheet); sheets "(2 OF n)" … the tables (and, for the
     section, the general notes) at the same plot scale, packed top-down in columns, a table longer than a sheet continued on the next with
     "(CONTINUED)". Paper D is unchanged (one sheet each). Blocks: { t: 'table', title, cols, rows } | { t: 'notes', title, lines, wc }. */
  const blockDraw = (D, b, x, y) => b.t === 'notes' ? DW().notes(D, D.layer('ANNO-TEXT', 7), x, y, b.title, b.lines, b.wc) : DW().table(D, D.layer('TABL', 7), x, y, b.cols, b.rows, b.title);
  /* CAD-4 (2026-12-13, engineer: "make everything at least 0.125 in"; MassDOT text 0.125 in minimum): paper D's text height STX
     (plotted in; paper B TXB and the output tabs DW().TXT, 0.10 as before) and every paper D drawing made here (sheetD(D, true)) floors
     each text at TMIN plotted (D.text: hh at least TMIN x D.k), titles and larger texts as they are; D.txt0 makes the drawing functions
     of engine/drawings.js use STX. */
  const STX = 0.125, TMIN = 0.125, TXB = 0.125; let PAPD = false;   // PAPD: build() is drawing paper D (blockBox measures at its text)
  /* CAD-4: mkClr() -> clr(x, s, hh): true unless a centred text s at x would come within 0.4 h of the last one let through (the diagram
     value labels at the tenth points; with 0.125 in text the closest ran together: every other one is then left out) */
  const mkClr = () => { let last = -Infinity; return (x, s, hh) => { const w = DW().fit.txW(s, hh), hh0 = Math.max(hh, DW().TF.v); if (x - w / 2 < last + 0.4 * hh0) return false; last = x + w / 2; return true; }; };
  /* fn(D, c) drawn with DW().TF.v, the floor txW and tWs measure with, at D's floor (paper D) or 0 */
  function runFn(D, fn, c) { const T = DW().TF, o = T.v; T.v = D.th ? D.th(0) : 0; try { fn(D, c); } finally { T.v = o; } }
  function sheetD(D, on) { D.pB = !on; D.txt0 = on ? STX : TXB; D.th = hh => Math.max(hh, TMIN * D.k); const t0 = D.text; D.text = (l, x, y, hh, s, j, rot) => t0(l, x, y, Math.max(hh, TMIN * D.k), s, j, rot); return D; }
  function blockBox(b) { const D = sheetD(X_().drawing({ prefix: 'S-', fmt: X_().fmtFtIn16, close: true, dimArrows: true }), PAPD); D.k = 1; D.h = PAPD ? STX : TXB; runFn(D, D_ => blockDraw(D_, b, 0, 0)); return D.bbox(0); }   // CAD-4: at the paper's text height (PAPD)   // [x0, y0, x1, y1] in plotted inches, origin at (0, 0)
  /* the pages of blocks in the drawing area aw x ah (plotted inches): [[{ b, x, y }]] with x, y the block's origin from the area's top left */
  /* CAD-5 (2026-12-13): a table wider than aw (paper B with 0.125 in text) in groups of its columns, the first column (the row's name) repeated
     in each, the groups after the first titled "(CONTINUED)"; a table as wide as aw or narrower as it is */
  function colSplit(b0, aw) {
    const Wb = t => { const q = blockBox(t); return q[2] - q[0]; };
    if (Wb(b0) <= aw) return [b0];
    // a cell longer than its share: the widest column's cells in lines of at most nc characters (broken after ", " or a space), the
    // continuation lines as rows with the other cells blank, the fewest lines at which the table fits; still too wide at 24 characters: the
    // next widest column likewise (else, as below, by columns)
    const cell = v => String(v == null ? '' : v), brk = (t, nc) => { const out = []; let cur = ''; cell(t).split(/(?<=, )|(?<= )/).forEach(w => { if (cur && (cur + w).trimEnd().length > nc) { out.push(cur.trimEnd()); cur = w; } else cur += w; }); if (cur) out.push(cur.trimEnd()); return out.length ? out : ['']; };
    const wrapC = (t, j, nc) => ({ ...t, rows: t.rows.flatMap(r => brk(r[j], nc).map((q, i) => r.map((v, c) => c === j ? q : i ? '' : v))) });
    let b = b0; const done = new Set();
    for (let pass = 0; pass < b0.cols.length; pass++) {
      let j = -1, L = 24; b.cols.forEach((_, c) => { if (done.has(c)) return; const l = Math.max(...b.rows.map(r => cell(r[c]).length)); if (l > L) { L = l; j = c; } });
      if (j < 0) break; done.add(j); let t = b;
      for (let nc = L - 4; nc >= 24; nc -= 4) { t = wrapC(b, j, nc); if (Wb(t) <= aw) return [t]; }
      b = wrapC(b, j, 24); }
    const n = b.cols.length, W = cols => Wb({ ...b, cols: cols.map(i => b.cols[i]), rows: b.rows.map(r => cols.map(i => r[i])) });
    if (n < 3) return [b];
    const out = []; let i = 1;
    while (i < n) { const g = [0, i]; i++; while (i < n && W([...g, i]) <= aw) g.push(i++); out.push(g); }
    return out.map((g, k) => ({ ...b, title: k ? `${b.title} (CONTINUED)` : b.title, cols: g.map(c => b.cols[c]), rows: b.rows.map(r => g.map(c => r[c])) }));
  }
  function blockPages(blocks, aw, ah) {
    const gapY = 0.25, gapX = 0.5, list = [];
    blocks = blocks.flatMap(b => b.t === 'table' ? colSplit(b, aw) : [b]);   // CAD-5: a table wider than the area in column groups
    blocks.forEach(b => { if (b.t !== 'table') { list.push(b); return; } let rows = b.rows, first = true;   // a table taller than the area: continued
      while (rows.length) { let n = rows.length; const part = m => ({ ...b, title: first ? b.title : `${b.title} (CONTINUED)`, rows: rows.slice(0, m) }); const H = m => { const q = blockBox(part(m)); return q[3] - q[1]; };
        while (n > 1 && H(n) > ah) n--; list.push(part(n)); rows = rows.slice(n); first = false; } });
    const pages = [[]]; let cx = 0, cy = 0, cw = 0;
    list.forEach(b => { const q = blockBox(b), w = q[2] - q[0], hh = q[3] - q[1];
      if (cy > 0 && cy + hh > ah) { cx += cw + gapX; cy = 0; cw = 0; }
      if (cx > 0 && cx + w > aw) { pages.push([]); cx = 0; cy = 0; cw = 0; }
      pages[pages.length - 1].push({ b, x: cx - q[0], y: -cy - q[3] }); cy += hh + gapY; cw = Math.max(cw, w); });
    return pages;
  }
  const pageFn = items => (D, C) => items.forEach(p => blockDraw(D, p.b, p.x * D.k, p.y * D.k));
  /* the blocks of the paper-B continuation sheets: the framing plan's tables; the typical section's general notes and quantity tables */
  const planBlocks = G => DW().planTables(G).map(q => ({ t: 'table', ...q }));
  function secBlocks(G, RS) {
    const Q = quantities(G, RS);
    return [{ t: 'notes', title: 'GENERAL NOTES', lines: DW().secNotes(G), wc: 90 }, { t: 'table', title: 'ESTIMATED QUANTITIES (WHOLE BRIDGE)', cols: ['ITEM', 'QUANTITY', 'UNIT'], rows: Q.rows },
      { t: 'table', title: 'WELD QUANTITIES (WHOLE BRIDGE): FILLET WELD METAL = w^2/2 x LENGTH x 490 PCF; LENGTH = LINES x WELDED LENGTH', cols: ['WELD', 'SIZE', 'LINES', 'LENGTH (FT)', 'WELD METAL (LB)'],
        rows: Q.welds.map(q => [q.k, dIn(q.w), String(q.lines), f0(q.Lft), f0(q.wt)]).concat([['TOTAL', '', '', f0(Q.welds.reduce((a, q) => a + q.Lft, 0)), f0(Q.welds.reduce((a, q) => a + q.wt, 0))]]) }];
  }

  /* ---------- girder section and loads (GSEC, 2026-12-01; engineer request: "Add a sheet to the DXF output for the girder section … the
     girder with all the geometry, the slab, the rebar … a summary of the loading DC, DC2, DW, LL and the LLDFs") ----------
     One sheet per girder type (P.girders[pg]) that a girder line uses, drawn for the type's design line (as results() and the output tabs).
     Display only: every value is read from the engines with the inputs the tabs give them, nothing is worked here:
       sections       SBDSections.card with index.html calc()'s deck, materials and n (the Section properties tab), one per distinct plate
                      set along the girder (GSALL, 2026-12-08: over every plate segment, see gsecData; before: the LLDF regions' sections only); b_eff SBDModel.beffOf on the line (SBDAnalysis.lineOf); the longitudinal bars
                      SBDModel.rebarAt (A_r = A_b b_eff / s, #1799) and the transverse bars they sit on (deckDesign, else SBDModel.LB_DEF);
       loads, LLDF    SBDLoads.compute(SBDLoads.fromModel(view, { girder: pg })) as ui/loads.js calc (the Loads & LLDF tab with this type),
                      the steel SBDLoads.steelWeight, DC1 per top flange width SBDLoads.segDC1, the ranges SBDLldf.ranges;
       live load      HL-93 and IM of SBDAnalysis.settings; with the results (RS) the analysis steps an.M.LL.s<k>, an.M.LL.p<k>,
                      an.R.LL.<k> of the type's plate girder (Analysis tab).
     gsecData(P, pg, RS) returns those values (tests compare them to the engines); gsecView draws one section; the sheet: the sections one
     under the other with their property tables, the load tables beside them (paper D; on paper B, or when the tables do not fit beside
     them, each section on a sheet of its own and the tables on the next sheets, as the plan and section continuation sheets). */
  const BARN = [['#3', 0.11], ['#4', 0.20], ['#5', 0.31], ['#6', 0.44], ['#7', 0.60], ['#8', 0.79], ['#9', 1.00], ['#10', 1.27], ['#11', 1.56]];   // = engine/deck.js BARS (tests check it)
  const barNm = A => { const b = BARN.find(q => Math.abs(q[1] - A) < 1e-9); return b ? b[0] : `${f2(A)} IN2 BAR`; };
  const pIn = v => `${frac(v, 16)}"`;   // a plate or slab size to 1/16 in
  const uf = (x, d) => window.SharedUnits.fmt(x, d), ui = x => window.SharedUnits.fmtInt(x);   // the tabs' formats
  const GS_SRC = 'SOURCE: STEEL BRIDGE DESIGN, LOADS & LLDF TAB';
  const stFI = x => { const t = dFI(x * 12); return t.includes("'") ? t : `0'-${t}`; };   // GSALL: a station (ft) in feet-inches, 0'-0" (not 0") under 1 ft
  function gsecData(P, pg, RS) {
    const MD = window.SBDModel, SEC = window.SBDSections, OWN = window.SBDOwners, LD = window.SBDLoads, AN = window.SBDAnalysis, LL = window.SBDLldf;
    const g0 = P.girders[pg], dl = MD.designLine(P, g0), PV = MD.atLine ? MD.atLine(P, pg, dl) : P, g = PV.girders[pg];
    const j = AN && AN.lineOf ? AN.lineOf(PV, g) : dl, lines = MD.typeLines(P, pg);
    const d = P.deck || {}, m = P.materials, GR = MD.GRADES, own = P.ownerRules || { owner: 'AASHTO' }, xs = P.xs || MD.defaultXs(P);
    const lf = OWN.loadFactors(own.owner, own.eta, xs.nb);
    const nr = SEC.modularRatio(m.concrete.fc, m.concrete.wcE > 0 ? m.concrete.wcE : m.concrete.wc, m.concrete.K1, m.concrete.nRule);
    const beff = MD.beffOf(PV, g, j), comp = d.composite !== false;
    const deck = { composite: d.composite, ts: d.ts, haunch: OWN.haunchInProps(d.haunch, lf), beff, rebar: MD.deckRebar(P) };   // index.html calc()
    const mat = MD.fywMat(P, { Fyt: GR[m.steel.top].Fy, Fyb: GR[m.steel.bot].Fy, Fyw: GR[m.steel.web].Fy, Fyr: m.rebar.Fyr, fc: m.concrete.fc });   // HYB-1: F_yw used ≤ 1.20 F_yf,min (Art. 6.10.1.3), as index.html calc()
    const rb = MD.rebarAt(P, beff), dd = { ...(MD.LB_DEF || {}), ...((P.deckDesign && typeof P.deckDesign === 'object') ? P.deckDesign : {}) };
    const tr = { top: +dd.barTop > 0 ? +dd.barTop : 0, bot: +dd.barBot > 0 ? +dd.barBot : 0, sTop: +dd.sTop > 0 ? +dd.sTop : null, sBot: +dd.sBot > 0 ? +dd.sBot : null, on: !!(P.deckDesign && P.deckDesign.on === true) };
    // loads and factors (ui/loads.js calc with this type)
    let L = null, Lerr = null;
    try { const q = LD.fromModel(PV, { girder: pg }), R = LD.compute(q.b, q.p);
      if (R.errors && R.errors.length) Lerr = R.errors.join(' ');
      else { L = R; L.steelW = LD.steelWeight(g.segments, q.b.allow, g.id); L.allow = q.b.allow; L.segDC1 = LD.segDC1(R.dead, g.segments); L.rng = LL && LL.ranges ? LL.ranges(R, q.b.tsDeck, q.b.nb) : []; } } catch (e) { Lerr = e.message; }
    /* the sections (GSALL, 2026-12-08, engineer: "draw every distinct plate set along the girder"; display only): one per distinct plate set
       (D, tw, topB, topT, botB, botT; a rolled segment by its shape and equivalent plates) over all of the type's plate segments, in the order
       of its first station; ranges: its runs of contiguous segments [x0, x1] (ft from CL brg. abut. 1, the type's segment stations). The LLDF
       regions it serves (engine/lldf.js regions): spans: the spans whose LLDF section (rg.x, mid-span unless entered) lies in it; piers: the
       piers whose zone (the support ± 0.2 of each adjacent span, the pier region's pieces) it enters over a length; negAt: the piers whose
       LLDF section (support − 0.01 ft) lies in it. Kind (the region of SBDSections.card): 'pos' where it serves a span (also when it enters a
       pier zone: positive, the piers noted, as before GSALL); else 'neg' where it enters a pier zone; else 'pos' with other = true (at no
       span section and in no pier zone, e.g. an end segment: properties for positive flexure). regs: the spans served ('pos') or the piers
       ('neg'). Before GSALL: one section per distinct plate set at the LLDF sections only (span mid-span, pier support − 0.01 ft). */
    const segs = g.segments, segOf = x => { const i = segs.findIndex(s => x >= s.x0 - 1e-9 && x <= s.x1 + 1e-9); return i >= 0 ? i : segs.length - 1; };   // as engine/lldf.js secAt
    const rlNm = s => (rlA(s) && window.SBDRolled ? window.SBDRolled.label(s) : ''), key = s => { const k = [s.D, s.tw, s.topB, s.topT, s.botB, s.botT].join('|'), r = rlNm(s); return r ? `${r}|${k}` : k; };
    const spL = (PV.spans || {}).lengths || [], cont = (PV.spans || {}).continuity !== 'simple' && spL.length > 1, sup = [0]; spL.forEach(v => sup.push(sup[sup.length - 1] + v));
    let regs = L ? L.regions : null; if (!regs) { try { regs = LL && LL.regions ? LL.regions(spL, cont, xs.skews, segs) : []; } catch (e) { regs = []; } }
    const secs = [];
    segs.forEach((s, si) => { const k = key(s); let q = secs.find(t => t.key === k);
      if (!q) secs.push(q = { kind: 'pos', key: k, p: { D: s.D, tw: s.tw, topB: s.topB, topT: s.topT, botB: s.botB, botT: s.botT }, regs: [], segs: [], negAt: [], spans: [], piers: [], ranges: [], other: false, rolled: rlNm(s) });
      const r = q.ranges[q.ranges.length - 1]; if (r && q.segs[q.segs.length - 1] === si - 1) r[1] = s.x1; else q.ranges.push([s.x0, s.x1]); q.segs.push(si); });
    const secAt = x => secs.find(q => q.segs.includes(segOf(x)));
    regs.forEach(rg => { if (rg.kind !== 'sup') { const q = secAt(rg.x); if (q) q.spans.push(rg.label); return; }
      const i = rg.i, x = sup[i] != null ? sup[i] : rg.x, z0 = x - 0.2 * ((sup[i] - sup[i - 1]) || 0), z1 = x + 0.2 * ((sup[i + 1] - sup[i]) || 0), q0 = secAt(rg.x - 0.01);
      secs.forEach(q => { if (q.ranges.some(([a, b]) => Math.min(b, z1) - Math.max(a, z0) > 1e-6) || q === q0) q.piers.push(rg.label); }); if (q0) q0.negAt.push(rg.label); });
    secs.forEach(q => { q.kind = q.spans.length || !q.piers.length ? 'pos' : 'neg'; q.other = !q.spans.length && !q.piers.length; q.regs = q.kind === 'pos' ? q.spans.slice() : q.piers.slice();
      if (q.kind === 'neg') q.negAt = []; q.first = q.ranges[0][0]; });
    secs.sort((a, b) => a.first - b.first);
    secs.forEach(q => { q.c = SEC.card(q.p, deck, mat, nr.n, { region: q.kind, rebarInPositive: d.rebarInPositiveMp }); });
    // live load
    const S = AN && AN.settings ? AN.settings(PV) : { im: 33, imf: 15 }, A = RS && RS.pg && RS.pg[pg] && RS.pg[pg].an, st = A && A.steps ? A.steps : [];
    const llOf = re => st.filter(s => re.test(s.id)).map(s => ({ id: s.id, v: s.value, x: (/ at x = ([\d.]+) ft/.exec(s.label) || [])[1] || '' }));
    const ll = A ? { M: llOf(/^an\.M\.LL\.s\d+$/), Mn: llOf(/^an\.M\.LL\.p\d+$/), R: llOf(/^an\.R\.LL\.\d+$/), pl: !!A.pl } : null;
    return { P, PV, pg, g, lbl: str(g.label || g.id).toUpperCase(), j, lines: lines.length ? lines : [dl], beff, comp, d, lf, nr, mat, rb, tr, L, Lerr, secs, S, ll, grade: m.steel };
  }
  /* one section, its girder centreline at x = 0, y up from the bottom of the steel; returns its extents [x0, y0, x1, y1] (text widths in).
     SBTYP (2026-12-29, engineer: "the girder typical section showing the plate sizes, rebar, etc has been removed" from the plans): V.pl =
     { gs (labels), n (the type's sections), nr [studs a row], d, hs (stud diameter, height), ref (the stud pitch sheet) }: the plan set's TYPICAL
     GIRDER SECTION, the same drawing with the studs and the flange-to-web welds, the slab cut at 5 ft (or 1 ft past the flanges; not more than b_eff), without the design values (b_eff, A_r, neutral axes, properties) */
  function gsecView(D, V, q) { const pl = V.pl, wf = pl && !q.rolled ? fwSize(V.P, q.p) : 0;
    const i0S = D.mark(), h = D.h, p = q.p, c = q.c, F = DW().fit, ly = { g: D.layer('GRDR', 5), dk: D.layer('DECK', 7), rb: D.layer('REBR', 1), d: D.layer('DIMS', 7), t: D.layer('ANNO-TEXT', 7), c: D.layer('CNTR', 8), tb: D.layer('TABL', 7) };
    const cl = D.ltype('CENTER'), hid = D.ltype('HIDDEN'), dk = V.d, hh = +dk.haunch || 0, ts = +dk.ts || 0, tdk = Math.max(ts, +dk.tdeck || ts), be = pl ? Math.min(V.beff, Math.max(60, Math.max(p.topB, p.botB) + 24)) : V.beff, d = p.botT + p.D + p.topT, yS0 = d + hh, yS1 = yS0 + ts, half = Math.max(p.topB, p.botB) / 2;
    const box = [-Math.max(be / 2, half), 0, Math.max(be / 2, half), yS0 + tdk], grow = (x0, y0, x1, y1) => { box[0] = Math.min(box[0], x0); box[1] = Math.min(box[1], y0); box[2] = Math.max(box[2], x1); box[3] = Math.max(box[3], y1); };
    // steel, haunch, slab (integral wearing surface hidden), girder centreline
    D.rect(ly.g, -p.botB / 2, 0, p.botB / 2, p.botT); D.rect(ly.g, -p.tw / 2, p.botT, p.tw / 2, p.botT + p.D); D.rect(ly.g, -p.topB / 2, p.botT + p.D, p.topB / 2, d);
    if (hh > 0) { D.line(ly.dk, -p.topB / 2, d, -p.topB / 2, yS0); D.line(ly.dk, p.topB / 2, d, p.topB / 2, yS0); DW().fills.poly(D, ly.dk, [[-p.topB / 2, d], [p.topB / 2, d], [p.topB / 2, yS0], [-p.topB / 2, yS0]]); }   // SFIL: the haunch
    if (pl) { const yt = yS0 + tdk, ym = yS0 + 0.74 * tdk, a = 0.35 * h; [yS0, yt].forEach(y => D.line(ly.dk, -be / 2, y, be / 2, y)); if (tdk > ts + 1e-9) D.line(ly.dk, -be / 2, yS1, be / 2, yS1, hid); DW().fills.poly(D, ly.dk, [[-be / 2, yS0], [be / 2, yS0], [be / 2, yt], [-be / 2, yt]]);   // SBTYP: the slab goes on past the cut: break lines at its ends
      [-be / 2, be / 2].forEach(x => D.pline(ly.c, [[x, yS0 - 0.6 * h], [x, ym - a], [x - a, ym - a / 3], [x + a, ym + a / 3], [x, ym + a], [x, yt + 0.6 * h]], false)); }
    else { D.rect(ly.dk, -be / 2, yS0, be / 2, yS1); if (tdk > ts + 1e-9) D.rect(ly.dk, -be / 2, yS1, be / 2, yS0 + tdk, hid); }
    D.line(ly.c, 0, -1.5 * h, 0, yS0 + tdk + 1.5 * h, cl);
    const lab = [], G = V.grade || {}, gr = k => G[k] ? ` (GR. ${str(G[k]).toUpperCase()})` : '';
    // the deck bars: longitudinal bars at their size and spacing about the centreline, on the transverse bars (a strip across b_eff)
    const clr = (r, k) => `CLR. ${frac(r.cov, 16)}"${k === 'top' && tdk > ts + 1e-9 ? ' BELOW THE WEARING SURFACE' : ''}`;   // SBTYP: the top cover is from the top of the structural thickness (SBDModel.rebarAt)
    [['top', yS1, -1, 'TOP'], ['bot', yS0, 1, 'BOT.']].forEach(([k, yf, sg, K]) => { const r = V.rb[k]; if (!r) return;
      const face = k === 'top' ? 'TOP' : 'BOTTOM';
      if (r.src === 'bars') { const yc = yf + sg * r.c, n = Math.max(1, Math.floor(be / r.s + 1e-9)), xb = i => (i - (n - 1) / 2) * r.s;
        if (r.dbT > 0) { const y0 = yf + sg * r.cov, y1 = y0 + sg * r.dbT; D.rect(ly.rb, -be / 2 + 0.5, Math.min(y0, y1), be / 2 - 0.5, Math.max(y0, y1)); }
        for (let i = 0; i < n; i++) D.circle(ly.rb, xb(i), yc, r.dbL / 2);
        const tA = V.tr[k], sk = k === 'top' ? 'sTop' : 'sBot', DKD = window.SBDDeck && window.SBDDeck.DEF, tS = V.tr[sk] || (DKD && +DKD[sk] > 0 ? +DKD[sk] : null);   // SBSIMP (2026-12-02, text only): the spacing entered, else the deck design's default (engine/deck.js DEF), deck design on or off
        lab.push({ ax: xb(n - 1) + r.dbL / 2, ay: yc, s: pl ? [`${K} LONGIT. ${barNm(r.Ab)} @ ${frac(r.s, 16)}"`, r.dbT > 0 ? `${K} TRANSV. ${barNm(tA)}${tS ? ` @ ${frac(tS, 16)}"` : ''}, ${clr(r, k)}` : clr(r, k)] : [`${K} LONGIT. ${barNm(r.Ab)} @ ${frac(r.s, 16)}" (${n} SHOWN): A_r = A_b b_eff / s = ${uf(r.Ab, 3)}(${uf(be, 2)}) / ${uf(r.s, 2)} = ${uf(r.A, 3)} IN2`,
          `ON ${r.dbT > 0 ? `${barNm(tA)} TRANSV.${tS ? ` @ ${frac(tS, 16)}"` : ''}` : 'NO TRANSV. BARS'}, CLR. ${frac(r.cov, 16)}"; CENTROID ${uf(r.c, 3)}" FROM ${face} OF SLAB`] }); }
      else if (r.src === 'legacy') { const yc = yf + sg * (+r.c || 0); D.line(ly.rb, -be / 2, yc, be / 2, yc, D.ltype('DASHED'));
        lab.push({ ax: be / 2, ay: yc, s: [`${K} LONGIT. REINF. A_r = ${uf(+r.A, 3)} IN2 AS SAVED (LEGACY), CENTROID ${uf(+r.c, 3)}" FROM ${face} OF SLAB`, 'NO BARS PICKED (CROSS-SECTION TAB, DECK CARD)'] }); }
      else lab.push({ ax: be / 2, ay: yf + sg * Math.min(2, ts / 4), s: [`NO ${K} LONGITUDINAL BARS ENTERED (A_r = 0)`] }); });
    if (pl) lab.push({ ax: be / 2, ay: (yS0 + yS1) / 2, s: [tdk > ts + 1e-9 ? `DECK ${pIn(tdk)} TOTAL: ${pIn(ts)} STRUCTURAL + ${pIn(tdk - ts)} INTEGRAL WEARING SURFACE` : `DECK ${pIn(ts)}`, `f'c = ${uf(+V.mat.fc, 2)} KSI`] });
    else lab.push({ ax: be / 2, ay: (yS0 + yS1) / 2, s: [`SLAB t_s = ${pIn(ts)} STRUCTURAL${tdk > ts + 1e-9 ? `, ${pIn(tdk)} TOTAL (${pIn(tdk - ts)} INTEGRAL WEARING SURFACE: DEAD LOAD ONLY)` : ''}`,
      `f'c = ${uf(+V.mat.fc, 2)} KSI, n = ${uf(V.nr.n, 3)}${V.comp ? '' : '; NONCOMPOSITE: THE DECK IS NOT IN THE SECTION PROPERTIES'}`] });
    if (hh > 0) lab.push({ ax: p.topB / 2, ay: d + hh / 2, s: [`HAUNCH ${pIn(hh)}${V.lf.h0 && !pl ? ' (TAKEN AS 0 IN THE SECTION PROPERTIES: OWNER RULE)' : ''}`] });
    // a rolled segment (ROLL): named by its shape, the flanges and web given as its equivalent plates (no "TOP FL." plate callouts, as the other sheets)
    const rn = q.rolled ? str(q.rolled).toUpperCase() : '', eq = q.rolled ? ` (${rn}, EQUIV. PLATE)` : '';
    lab.push({ ax: p.topB / 2, ay: d - p.topT / 2, s: [q.rolled ? `FLANGE ${pIn(p.topB)} x ${pIn(p.topT)}${eq}` : `TOP FL. ${pIn(p.topB)} x ${pIn(p.topT)}${gr('top')}`] });
    lab.push({ ax: p.tw / 2, ay: p.botT + p.D * (pl ? 0.6 : 0.3), s: q.rolled ? [`ROLLED SHAPE ${rn}${gr('web')}`, `WEB ${pIn(p.D)} x ${pIn(p.tw)}${eq}`] : [`WEB ${pIn(p.D)} x ${pIn(p.tw)}${gr('web')}`] });
    lab.push({ ax: p.botB / 2, ay: p.botT / 2, s: [q.rolled ? `FLANGE ${pIn(p.botB)} x ${pIn(p.botT)}${eq}` : `BOT. FL. ${pIn(p.botB)} x ${pIn(p.botT)}${gr('bot')}`] });
    if (pl && pl.nr.length) { const n = pl.nr[0], sp = n > 1 ? Math.min(6 * pl.d, (p.topB - 3) / (n - 1)) : 0;   // the studs, spaced as the shear connector detail
      for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * sp; D.rect(D.layer('STUD', 2), x - pl.d / 2, d, x + pl.d / 2, d + pl.hs - 0.375); D.rect(D.layer('STUD', 2), x - pl.d * 0.8, d + pl.hs - 0.375, x + pl.d * 0.8, d + pl.hs); }
      lab.push({ ax: (n - 1) / 2 * sp + pl.d / 2, ay: d + 0.3 * Math.max(hh, 1), s: [`${dIn(pl.d)} DIA. x ${dIn(pl.hs)} HEADED STUDS, ${pl.nr.join(' OR ')} PER ROW`, `PITCH: SEE THE GIRDER ELEVATION${pl.ref ? `, ${pl.ref}` : ''}`] }); }
    else if (pl && V.comp) lab.push({ ax: 0.3 * p.topB, ay: d + 0.3 * Math.max(hh, 1), s: [`${dIn(pl.d)} DIA. x ${dIn(pl.hs)} HEADED STUDS`, 'ROWS AND PITCH: RESULTS NOT CALCULATED'] });
    // centroid and plastic neutral axis (the Section properties tab's values), across the section
    const na = pl ? [] : [[V.comp ? (q.kind === 'pos' ? c.cn : c.cr) : c.s, V.comp ? (q.kind === 'pos' ? 'ELASTIC N.A., SHORT-TERM COMPOSITE (n)' : 'ELASTIC N.A., STEEL + LONGIT. DECK BARS') : 'ELASTIC N.A., STEEL'], [{ yb: c.yp }, `PLASTIC N.A. (${q.kind === 'pos' ? 'POSITIVE' : 'NEGATIVE'} M_p)`]];
    na.forEach(([s, t], i) => { if (!s || !isFinite(s.yb)) return; const y = s.yb, w = (y > yS0 ? be / 2 : half) + 0.6 * h;
      D.line(ly.c, -w, y, w, y, i ? D.ltype('PHANTOM') : cl); lab.push({ ax: w, ay: y, s: [`${t}: y = ${uf(y, 3)}" FROM BOTTOM OF STEEL`] }); });
    // the callouts: one column right of the slab, in the order of their anchors, each block at its anchor's height or below the one above
    const xL = Math.max(be / 2, half) + 1.2 * h, xc = xL + 2.2 * h, lh = 0.8 * h, gap = 1.25 * h; let prev = Infinity;
    lab.sort((a, b) => b.ay - a.ay); let lift = 0; if (pl) { let q0 = Infinity; lab.forEach(L => { const H = L.s.length * gap, top = Math.min(L.ay + H / 2, q0 - 0.35 * h); if (L.ay >= d - p.topT) lift = Math.max(lift, L.ay + H / 2 - top); q0 = top - H; }); }   // SBTYP: the block of callouts at the deck and top flange centered on their anchors
    lab.forEach(L => { const H = L.s.length * gap, top = Math.min(L.ay + H / 2 + (L.ay >= d - p.topT ? lift / 2 : 0), prev - 0.35 * h), mid = top - H / 2;
      D.line(ly.t, L.ax, L.ay, xL, L.ay); DW().arrow(D, ly.t, [L.ax, L.ay], [xL, L.ay]); D.line(ly.t, xL, L.ay, xc - 0.3 * h, mid);   // LDRA: the arrowhead at the anchor
      L.s.forEach((s, i) => { const y = top - 0.95 * h - i * gap; D.text(ly.t, xc, y, lh, s); grow(xc, y, xc + F.txW(s, lh), y + lh); });
      prev = top - H; grow(xL, prev, xc, top); });
    // b_eff above the slab; the web depth D and the steel depth d left of the girder
    const yT = yS0 + tdk, yB = yT + 2.2 * h; if (!pl) { D.dimH(ly.d, -be / 2, be / 2, yB, yT, `b_eff = ${uf(be, 2)}" (${dFI(be)}), LINE G${V.j + 1}`); grow(-be / 2, 0, be / 2, yB + h); }
    const vd = (y0, y1, x, t) => { const w = F.txW(t, h); if (w + 0.8 * h <= y1 - y0) { D.dimV(ly.d, y0, y1, x, x, t); return; }
      D.dimV(ly.d, y0, y1, x, x, ' '); D.text(ly.t, x - 0.5 * h, (y0 + y1) / 2 - 0.4 * h, h, t, 2); grow(x - 0.5 * h - w, y0, x, y1); };
    if (wf > 0) { const iW = D.mark(); weld(D, ly.t, p.tw / 2, p.botT, dIn(wf), true, 'fillet', 'TYP. TOP AND BOT.', 1); const b = D.bbox(iW); grow(b[0], b[1], b[2], b[3]); }   // SBTYP: the flange-to-web weld symbol
    const x1 = -half - 2.5 * h, x2 = -half - 5 * h;
    if (pl) { D.dimV(ly.d, p.botT, p.botT + p.D, x1, -half, 'WEB <>'); D.dimV(ly.d, 0, d, x2, -half, 'GIRDER <>'); grow(x2 - 1.5 * h, 0, x1, d); } else { vd(p.botT, p.botT + p.D, x2, `D = ${pIn(p.D)}`); vd(0, d, x1, `d = ${pIn(d)}`); grow(x2 - h, 0, x1, d); }
    // title over it
    /* GSALL (2026-12-08): the title, the regions the plate set serves and every station range where it occurs (lines of 0.8 h, wrapped) */
    if (pl) { const ttl = `TYPICAL GIRDER SECTION${pl.n < 2 ? '' : q.other ? '' : q.kind === 'pos' ? ', POSITIVE MOMENT REGION' : ', PIER REGION'}`, yT0 = DW().vtitle(D, ly.t, 0, Math.min(box[1], 0), ttl, { hh: 1.3 }) - 1.1 * h,
        T0 = [pl.gs, ...(pl.n < 2 ? ['FULL LENGTH'] : wrapLines(`STATIONS FROM CL BRG. ABUT. 1: ${q.ranges.map(([a, b]) => `${stFI(a)} TO ${stFI(b)}`).join(', ')}`, 0.8 * h, 60 * 0.9 * 0.8 * h))];
      T0.forEach((s, i) => D.text(ly.t, 0, yT0 - i * 1.4 * h, 0.8 * h, s, 1)); const w0 = Math.max(F.txW(ttl, 1.3 * h), ...T0.map(s => F.txW(s, 0.8 * h))); grow(-w0 / 2, yT0 - (T0.length - 1) * 1.4 * h - 0.1 * h, w0 / 2, 0); return box; }
    const kind = q.other ? 'GIRDER SECTION (PROPERTIES FOR POSITIVE FLEXURE)' : q.kind === 'pos' ? 'POSITIVE MOMENT SECTION' : 'NEGATIVE MOMENT (PIER) SECTION', sg = q.segs.map(i => `${i + 1}`).join(', '), U_ = s => str(s).toUpperCase();
    const ZN = 'SUPPORT ± 0.2 OF EACH ADJACENT SPAN', pz = q.kind === 'pos' ? q.piers.map(U_) : [];
    const t1 = `${kind}${V.comp ? ', COMPOSITE' : ', NONCOMPOSITE'}`;
    const t2 = q.other ? 'AT NO SPAN LLDF SECTION AND IN NO PIER ZONE: THE PROPERTIES ARE FOR POSITIVE FLEXURE'
      : q.kind === 'pos' ? `${q.spans.map(U_).join(', ')} (POSITIVE MOMENT)${pz.length ? `; ALSO IN THE ${pz.join(', ')} ZONE${pz.length > 1 ? 'S' : ''} (${ZN}${q.negAt.length ? `; SAME PLATES AT THE ${q.negAt.map(U_).join(', ')} SECTION` : ''}): POSITIVE PROPERTIES SHOWN` : ''}`
      : `${q.piers.map(U_).join(', ')} (NEGATIVE MOMENT; IN THE PIER ZONE, ${ZN})`;
    const t3 = `${V.lbl} PLATE SEGMENT${q.segs.length > 1 ? 'S' : ''} ${sg}, STATIONS FROM CL BRG. ABUT. 1: ${q.ranges.map(([a, b]) => `${stFI(a)} TO ${stFI(b)}`).join(', ')}`;
    const wW = Math.max(box[2] - box[0], 90 * 0.9 * 0.8 * h), tl = [...wrapLines(t2, 0.8 * h, wW), ...wrapLines(t3, 0.8 * h, wW)];
    /* MDSTY phase 5 (2026-12-10): the title and its scale under the section, centered on it, the regions and stations under them (before: all
       three over the section, left-aligned at its left edge); the properties tables under those */
    const cxT = (box[0] + box[2]) / 2, yTi = DW().vtitle(D, ly.t, cxT, Math.min(box[1], 0), t1, { hh: 1.3 }), yL = yTi - 0.66 * h;
    tl.forEach((s, i) => D.text(ly.t, cxT, yL - i * 1.2 * h, 0.8 * h, s, 1));
    const wT = Math.max(F.txW(t1, 1.3 * h), ...tl.map(s => F.txW(s, 0.8 * h))); grow(cxT - wT / 2, yL - (tl.length - 1) * 1.2 * h - 0.1 * h, cxT + wT / 2, 0);
    // the section's properties (the Section properties tab, this segment and region)
    const row = (n, s) => s ? [n, uf(s.A, 2), uf(s.yb, 3), ui(s.I), ui(s.St), ui(s.Sb)] : null;
    const rows = [row('STEEL', c.s), row('LONG-TERM 3n', c.c3), row('SHORT-TERM n', c.cn), c.comp ? row('STEEL + REBAR', c.cr) : null].filter(Boolean);
    const yTb = Math.min(box[1], 0) - 2 * h, T = DW().table, x0 = box[0];
    const T1 = T(D, ly.tb, x0, yTb, ['SECTION', 'A (IN2)', 'Y FROM BOTTOM (IN)', 'I (IN4)', 'S TOP OF STEEL (IN3)', 'S BOTTOM (IN3)'], rows, 'SECTION PROPERTIES (SECTION PROPERTIES TAB)');
    const kv = [['n', uf(V.nr.n, 3)], ...(c.comp ? [[`b_eff (LINE G${V.j + 1})`, `${uf(be, 2)} IN`]] : []), ['d (STEEL)', `${uf(c.s.d, 3)} IN`], [`M_p (${c.region === 'pos' ? 'POSITIVE' : 'NEGATIVE'})`, `${uf(c.Mp, 1)} KIP-FT`], ['PNA y_p FROM BOTTOM', `${uf(c.yp, 3)} IN`],
      ['D6.1 CASE', str(c.pl.cs)], ['D_cp', `${uf(c.Dcp, 3)} IN`], ...(c.region === 'pos' && c.Dp != null ? [['D_t / D_p', `${uf(c.Dt, 3)} / ${uf(c.Dp, 3)} IN`]] : []), ...(c.region === 'neg' && c.comp ? [['D_c (STEEL + REBAR)', `${uf(c.Dc, 3)} IN`]] : []), ['R_h', uf(c.Rh, 3)]];
    /* CAD-5 (2026-12-13): paper B (0.125 in text), where the two tables side by side pass the drawing area's width (14.75 in): the second
       right of the section, from its top, where it fits there; else under the first */
    const iT2 = D.mark(); let T2 = T(D, ly.tb, x0 + T1.w + 2 * h, yTb, ['PROPERTY', 'VALUE'], kv, '');
    if (D.pB && T1.w + 2 * h + T2.w > 14.75 * D.k) { D.E.length = iT2; const bS = D.bbox(i0S), xS = bS[2] + 3 * h;
      T2 = T(D, ly.tb, xS, bS[3], ['PROPERTY', 'VALUE'], kv, ''); const b2 = D.bbox(iT2);
      if (b2[2] - x0 > 14.75 * D.k || b2[1] < yTb + h) { D.E.length = iT2; T2 = T(D, ly.tb, x0, T1.y - 2 * h, ['PROPERTY', 'VALUE'], kv, ''); grow(x0, T2.y, x0 + Math.max(T1.w, T2.w), yTb); }
      else grow(xS, b2[1], b2[2], bS[3]); grow(x0, T1.y, x0 + T1.w, yTb); }
    else grow(x0, Math.min(T1.y, T2.y), x0 + T1.w + 2 * h + T2.w, yTb);
    return box;
  }
  /* SBTYP: the plan set's typical girder section of the type pg (gtypData: gsecData with V.pl, see gsecView); gtyp draws its section C.q */
  function gtypData(C, pg) { const G = C.G, P = C.P, V = gsecData(P, pg, C.RS), gs = G.girders.filter(g => g.pg === pg), n = new Map(), st = P.studs || {};
    if (V.comp) gs.forEach(g => g.studs.forEach(z => n.set(+z.nr, (n.get(+z.nr) || 0) + 1))); const e = elevGroups(G).find(q => q.includes(gs[0]));
    V.pl = { gs: `GIRDER${gs.length > 1 ? 'S' : ''} ${labsOf(gs)}`, n: V.secs.length, nr: [...n].sort((a, b) => b[1] - a[1]).map(q => q[0]), d: +st.d || 0.875, hs: +st.h || 6, elev: elevTitle(e) }; return V; }
  function gtyp(D, C) { const V = C.V; gsecView(D, { ...V, pl: { ...V.pl, ref: sheetNo(C, V.pl.elev) } }, C.q); }
  /* the table blocks of the sheet (each { t, title, cols, rows } | { t: 'notes', title, lines, wc }) */
  function gsecBlocks(V, set) { const AB = set ? 'TABLED' : 'ABOVE';   // SBSET: the tables stand beside one another there
    const out = [], L = V.L, ln = j => `G${j + 1}${j === V.j ? ' (DESIGN)' : ''}`;
    if (!L) { out.push({ t: 'notes', title: 'LOADS AND DISTRIBUTION FACTORS', lines: [`NOT CALCULATED: ${str(V.Lerr || 'THE LOADS MODULE IS NOT AVAILABLE').toUpperCase()}`], wc: 80 }); return out; }
    const D = L.dead, pl = D.pl.some(v => v), ut = !!D.ut, LD = window.SBDLoads, MD = window.SBDModel;
    out.push({ t: 'table', title: `UNFACTORED DEAD LOADS PER GIRDER (KLF), ${str(LD.METHODS[D.method] || D.method).toUpperCase()}`,
      cols: ['LINE', 'CLASS', 'b_eff (IN)', 'DECK', 'HAUNCH', 'SIP', 'DC1', 'DC2', 'DW', ...(pl ? ['PL'] : []), ...(ut ? ['UT', 'UF'] : [])],
      rows: V.lines.map(j => [ln(j), str(LD.CLS[D.cls[j]] || D.cls[j]).toUpperCase(), uf(MD.beffOf(V.P, V.P.girders[V.pg], j), 2), uf(D.deck[j], 4), uf(D.haunch[j], 4), uf(D.sip[j], 4), uf(D.dc1[j], 4), uf(D.dc2[j], 4), uf(D.dw[j], 4), ...(pl ? [uf(D.pl[j], 4)] : []), ...(ut ? [uf(D.ut[j], 4), uf(D.uf[j], 4)] : [])]) });
    const sr = []; V.lines.forEach(j => ((L.segDC1 || [])[j] || []).forEach(r => { if (!r.base) sr.push([ln(j), uf(r.topB, 2), r.xr.map(([a, b]) => `${uf(a, 2)}-${uf(b, 2)}`).join(', '), uf(r.haunch, 4), uf(r.sip, 4), uf(r.dc1, 4)]); }));
    if (sr.length) out.push({ t: 'table', title: `DC1 OVER THE PLATE SEGMENTS OF OTHER TOP FLANGE WIDTHS (KLF; THE ${set ? 'DEAD LOAD TABLE' : 'TABLE ABOVE'}: b_f = ${uf(D.bf * 12, 2)} IN), AS THE ANALYSIS TAKES IT`, cols: ['LINE', 'b_f (IN)', 'SEGMENTS X (FT)', 'HAUNCH', 'SIP', 'DC1'], rows: sr });
    out.push({ t: 'table', title: 'LOADS ON THE DECK (EACH THE WHOLE LINE LOAD, SHARED TO THE GIRDERS AS NOTED)', cols: ['LOAD', 'CAT.', 'KLF', 'X (FT)', 'DISTRIBUTION'],
      rows: D.per.length ? D.per.map(q => [str(q.desc).toUpperCase(), str(q.cat), uf(q.plf, 4), uf(q.x, 2), str(LD.DIST[q.dist] || q.dist).toUpperCase()]) : [['NONE', '', '', '', '']] });
    const geo = L.regions[0].geo, rows = [];
    L.regions.forEach(rg => V.lines.forEach(j => { const m = rg.members[j]; if (!m) return; const sp = rg.kind === 'span';
      rows.push([str(rg.label).toUpperCase(), ln(j), uf(m.gM, 4), sp ? uf(m.gV, 4) : '-', uf(m.fatM, 4), sp ? uf(m.fatV, 4) : '-', uf((m.sk || rg.sk).scfM, 4), sp ? uf(m.rV, 4) : '-', str(m.method).toUpperCase()]); }));
    out.push({ t: 'table', title: `LIVE LOAD DISTRIBUTION FACTORS (LANES PER GIRDER): N_L = ${geo.NL}, ROADWAY ${uf(geo.roadway, 2)} FT, d_e L / R = ${uf(geo.deL, 2)} / ${uf(geo.deR, 2)} FT, g_DEFL = ${uf(L.regions[0].gDef, 4)}`,
      cols: ['REGION', 'LINE', 'g_M', 'g_V', 'g_fat,M', 'g_fat,V', 'r_M (SKEW)', 'r_V (SKEW)', 'METHOD'], rows });
    const S = V.S, lf = V.lf, cs = L.cases, bad = (L.rng || []).filter(q => !q.ok);
    const lines = [`HL-93 PER LANE: DESIGN TRUCK (REAR AXLE SPACING 14 TO 30 FT) OR DESIGN TANDEM, WITH IM = ${S.im}%, + LANE LOAD 0.64 KLF WITHOUT IM (AASHTO LRFD 10TH ED. 3.6.1.2, 3.6.1.3.1, 3.6.2.1).`,
      'NEGATIVE MOMENT AND INTERIOR REACTIONS: ALSO 90% OF TWO DESIGN TRUCKS + 90% OF THE LANE LOAD (3.6.1.3.1).',
      `FATIGUE: FATIGUE TRUCK WITH IM = ${S.imf}%, ONE LANE, FACTORS g_fat ${AB} (3.6.1.4).`, `OWNER: ${str(lf.o || 'AASHTO').toUpperCase()}; DESIGN LOAD MULTIPLIER m = ${uf(lf.m, 2)} ON LL+IM IN THE FACTORED COMBINATIONS${pl ? '; THE PEDESTRIAN LOAD PL TAKES NO DISTRIBUTION FACTOR, IM OR m (3.6.1.6)' : ''}.`];
    if (cs) lines.push(`${str(cs.cite).toUpperCase()}: TWO LIVE-LOAD CASES (N_L = ${cs.NL[0]} / ${cs.NL[1]}); THE FACTORS ${AB} ARE CASE 1; THE ANALYSIS TAKES THE MORE SEVERE AT EACH POINT (LOADS & LLDF TAB, ANALYSIS TAB).`);
    bad.forEach(q => lines.push(`OUTSIDE THE RANGE OF APPLICABILITY (TABLES 4.6.2.2.2b-1, 4.6.2.2.3a-1, 4.6.2.2.2d-1): ${str(q.region).toUpperCase()} ${str(q.name)} = ${uf(q.value, q.key === 'Kg' ? 0 : 2)}.`));
    out.push({ t: 'notes', title: 'LIVE LOAD (LL)', lines, wc: 100 });
    if (V.ll) { const r = [...V.ll.M.map((q, k) => [`SPAN ${k + 1}, LARGEST +M`, `${uf(q.v, 1)} KIP-FT`, q.x]), ...V.ll.Mn.map((q, k) => [`PIER ${k + 1}, -M`, `${uf(q.v, 1)} KIP-FT`, '']), ...V.ll.R.map((q, k) => [`SUPPORT ${k + 1}, REACTION`, `${uf(q.v, 2)} KIP`, ''])];
      out.push({ t: 'table', title: `UNFACTORED LL+IM PER GIRDER, LINE G${V.j + 1} (ANALYSIS TAB; HL-93 WITH THE FACTORS ${AB}${V.ll.pl ? ', PEDESTRIAN LOAD NOT INCLUDED' : ''})`, cols: ['EFFECT', 'LL+IM', 'AT X (FT)'], rows: r }); }
    const g = V.P.girders[V.pg], ov = !!(g.loads || g.df || g.loadsOverride === true || g.dfOverride === true);
    out.push({ t: 'notes', title: 'NOTES', wc: 100, lines: [`${GS_SRC} (GIRDER TYPE ${V.lbl}); SECTIONS: SECTION PROPERTIES TAB; LL+IM EFFECTS: ANALYSIS TAB. VALUES AS WORKED THERE.`,
      // GSALL (2026-12-08): what the sections are and which properties each shows (CLAUDE.md §6)
      'SECTIONS: ONE PER DISTINCT PLATE SET ALONG THE GIRDER, IN ORDER OF FIRST STATION, WITH EVERY STATION RANGE WHERE IT OCCURS.',
      'PROPERTIES: POSITIVE AT A SPAN\'S LLDF SECTION, ALSO WHERE IT ENTERS A PIER ZONE (SUPPORT ± 0.2 OF EACH ADJACENT SPAN); NEGATIVE IN A PIER ZONE AND AT NO SPAN SECTION; ELSE POSITIVE FLEXURE (E.G. END SEGMENTS).',
      `DC1 ${AB} EXCLUDES THE GIRDER STEEL: ${V.lbl} ${uf(L.steelW.avg, 4)} KLF AVERAGE (${uf(L.steelW.min, 4)} TO ${uf(L.steelW.max, 4)} KLF ALONG THE GIRDER) WITH ${uf(L.allow, 2)}% DETAIL ALLOWANCE, AND THE CROSS-FRAME POINT LOADS (ANALYSIS TAB).`,
      'DC2: BARRIERS, SIDEWALKS, CURBS, RAILINGS (COMPOSITE); DW: WEARING SURFACE AND OVERLAYS; UT, UF: UTILITIES (NONCOMPOSITE).',
      ...(!V.ll ? ['LL+IM MOMENTS AND REACTIONS: CALCULATE RESULTS (DRAWINGS TAB) TO LIST THEM HERE.'] : []),
      ...(ov ? [`GIRDER TYPE ${V.lbl} HAS ENTERED LOADS OR FACTORS IN USE ("OVERRIDE CALCULATED VALUE" OR A HAND-OFF): THE ANALYSIS USES THOSE (LOADS INPUT TAB); THIS SHEET LISTS THE CALCULATED VALUES.`] : [])] });
    return out;
  }
  /* SBGXS (2026-12-29): the section of plate segment si of type pg as a stand-alone CAD drawing (Section properties tab, Download DXF): the drawing
     and property tables of the girder section sheet (gsecData, gsecView), for the region that section serves */
  function gsecGraphic(P, pg, si) {
    const V = gsecData(P, pg, null), q = V.secs.find(t => t.segs.includes(si)) || V.secs[0], k = [12, 16, 24, 32].find(v => v >= 0.12 * Math.max(V.beff, 1.4 * (q.p.D + q.p.topT + q.p.botT))) || 48, D = window.SBDGraphics.newDrawing(0.1 * k);   // k: a plot scale (1" = 1'-0" and smaller), text 0.1 in
    gsecView(D, V, q);
    return { D, title: 'Girder section', file: `girder-section-${String(V.g.id || pg + 1).replace(/[^\w-]+/g, '-')}-segment-${si + 1}`, note: 'The girder section of the Drawings tab for this plate segment, with its section properties.' };
  }
  /* the sections one under the other (each with its property tables), from the top left at (0, 0); returns the extents */
  function gsecViews(D, V, wMax) {
    const h = D.h; let y = 0, x1 = 0, y0 = 0, x = 0, rowB = 0;
    if (wMax > 0) {   // GSALL (2026-12-08): paper D's section sheets: the sections left to right, a new row below where the next would pass wMax (model units)
      V.secs.forEach(q => { const i0 = D.mark(), b = DW().fills.scope(D, () => gsecView(D, V, q)), w = b[2] - b[0];
        if (x > 0 && x + w > wMax) { x = 0; y = rowB - 5 * h; rowB = y; }
        D.move(i0, x - b[0], y - b[3]); x1 = Math.max(x1, x + w); rowB = Math.min(rowB, y - (b[3] - b[1])); y0 = rowB; x += w + 6 * h; });
      return [0, y0, x1, 0]; }
    V.secs.forEach(q => { const i0 = D.mark(), b = DW().fills.scope(D, () => gsecView(D, V, q)); D.move(i0, -b[0], y - b[3]); x1 = Math.max(x1, b[2] - b[0]); y0 = y - (b[3] - b[1]); y = y0 - 5 * h; });   // SFIL: each section filled
    return [0, y0, x1, 0];
  }
  /* blocks in columns of height Hc (model units) from (x, y) down; returns the right edge */
  function gsecCols(D, blocks, x, y, Hc) {
    const k = D.k, gx = 0.5 * k, gy = 0.25 * k; let cx = x, cy = 0, cw = 0;
    blocks.forEach(b => { const q = blockBox(b).map(v => v * k), w = q[2] - q[0], hh = q[3] - q[1];
      if (cy > 0 && cy + hh > Hc) { cx += cw + gx; cy = 0; cw = 0; }
      blockDraw(D, b, cx - q[0], y - cy - q[3]); cy += hh + gy; cw = Math.max(cw, w); });
    return cx + cw;
  }
  /* the width (plotted in) of the blocks in columns of height ah (plotted in) */
  function gsecColsW(blocks, ah) { let w = 0, cy = 0, cw = 0; blocks.forEach(b => { const q = blockBox(b), bw = q[2] - q[0], hh = q[3] - q[1]; if (cy > 0 && cy + hh > ah) { w += cw + 0.5; cy = 0; cw = 0; } cy += hh + 0.25; cw = Math.max(cw, bw); }); return w + cw; }

  /* ---------- sheets (dxfSheet, dxfBuild) ---------- */
  const scaleName = k => DW().SCALE_NAME[k] || `1:${k}`;
  /* MDSTY (2026-12-10, engineer: the drawings to the MassDOT drafting style, Bridge Manual Part II Dwg 1.1.1 to 1.1.3, on the 34 x 22 sheet
     kept (11 x 17 prints stay exactly half size)): the title block is a box in the lower right corner of the inner border (paper D
     10.0 x 2.75 in, paper B 5.5 x 1.45 in; was a strip across the whole sheet) with DESIGNED BY / CHECKED BY / DATE on its left, the
     project, sheet title and scale in its middle, and "SHEET n OF N SHEETS" with the project number in a band along its bottom; the
     generated-by note runs along the bottom of the inner border left of it. The drawing area is the inner border's top part less the
     title block: a drawing fits where it is within the area's full width above the title block, or within the full height left of it;
     the drawing is centered left to right in the width it fits (it was placed top left). TBW, TBH2: the title block's width, height (in). */
  const TBW = p => p === 'B' ? 5.5 : 10.0, TBH2 = p => p === 'B' ? 1.45 : 2.75;
  /* the drawing area of a paper (plotted in): aw wide, top 1.0 in below the paper edge, bottom 0.95 in above it (the inner border 0.5 in
     and the note line); ah1 the height above the title block (to 0.3 in above it), aw2 the width left of it (to 0.3 in left of it) */
  const WIDE = 0.75;   // SBTYP: the typical section of the plan set: that much more width than the drawing area (0.125 in inside the border each side)
  const AREA = p => { const [pw, ph] = PAPER[p] || PAPER.D; return { aw: pw - 2.25, ah: ph - 1.95, ah1: ph - 1.8 - TBH2(p), aw2: pw - 2.25 - TBW(p) - 0.05 }; };
  /* MDSTY: the plotted pen widths (in) of this app's layers for the monochrome preview and print (SharedDxf.toSVG opt.pen): borders 0.0315
     (the MassDOT 0.03 in border and trim lines), title block and deck lines 0.0138, dimensions, centerlines and hidden lines 0.0051; the
     other layers by colour (SharedDxf.PEN_LW: girders 0.0197, plates and cross-frames 0.0138, text 0.0071) */
  const PEN_LAYER = { BRDR: 0.0315, TBLK: 0.0138, DECK: 0.0138, DIMS: 0.0051, CNTR: 0.0051, HIDN: 0.0051, 'GRDR-CNTR': 0.0051, 'BRNG-CNTR': 0.0051, TABL: 0.0071 };
  const penLw = l => PEN_LAYER[String(l).replace(/^S-/, '')];
  const pen = s => ({ k: s.k, lw: penLw });
  /* MDSTY phase 2 (2026-12-10): the view titles underlined, as MassDOT's (Part II sheets: view titles underlined): every horizontal text of
     the annotation layer (ANNO-TEXT) at 1.25 text heights or more gets a line 0.22 of its height below its baseline, as long as the text
     (its width as the preview's Arial draws it, SBDDrawings.fit.txW), on the same layer; nothing else moves */
  /* ---------- SBSET (2026-12-29): the plan set and the design sheets ----------
     The engineer, on the printed set: "split the set and fill the sheets". build(G, RS, { set }): 'P' the plans, 'D' the design sheets (loads,
     distribution factors, section properties, analysis diagrams, check summary, fatigue), each with its own cover, index and numbering; no set:
     every drawing on a sheet of its own, one list (the fingerprint tests' sheets). setOf(id): the set of a drawing.
     On paper D the drawings of a set share sheets (fillSheets; it replaces CAD-3's combining of consecutive small sheets):
       - unit: one drawing (or one standard detail), in one or more parts { fn, c, ks }, ks the plot scales a part may take, largest first: those
         at which it fits a sheet alone, up to CAPS (where the details were checked for texts over texts); a table or note has the one scale 1;
       - a unit goes on the first sheet of its family (FAM) it fits with what is there, else on a new one. fit(): every part at its largest scale,
         then the part with the largest area one scale down, until all fit; place(): each part at the highest, then leftmost, clear place, the
         corner over the title block left free. Texts keep their size on paper at every scale (0.125 in);
       - each part is drawn at its own scale, then scaled to the sheet's plot scale (scaleEnts: sizes on paper unchanged), as CAD-3 did. */
  const setOf = id => /^(gsec|diag|summ|fat)/.test(id) ? 'D' : 'P';
  const CAPS = { tgir: 16, oh: 12, bs: 6, jack: 12, ts: 8, sc: 8, std: 8, wt: 12, gsec: 12 };
  const FAM = [/^plan/, /^(erect|reac)/, /^elev/, /^(sec|tgir)/, /^spl/, /^(oh|bs|jack|cf|ts|wt|sc$|std)/, /^gsec/, /^diag/];
  function scaleEnts(D, i0, f) { for (let i = i0; i < D.E.length; i++) { const e = D.E[i]; e.pts.forEach(p => { p[0] *= f; p[1] *= f; }); if (e.pp) e.pp.forEach(p => { p[0] *= f; p[1] *= f; });
    if (e.r != null) e.r *= f; if (e.hh != null) e.hh *= f; if (e.t === 'DIM' && e.k != null) e.k *= f; } }
  /* groupBy(gs, key, tol): the items of gs in groups of the same key(g), numbers within tol of the group's first */
  const groupBy = (gs, key, tol) => { const o = []; gs.forEach(g => { const k = key(g), q = o.find(r => r.k.length === k.length && r.k.every((v, i) => typeof v === 'number' ? Math.abs(v - k[i]) <= tol : v === k[i])); if (q) q.g.push(g); else o.push({ k, g: [g] }); }); return o.map(r => r.g); };
  /* the girders one typical elevation serves: the same plates, bearings and field splices (positions within 0.01 ft). Connection plates,
     intermediate stiffeners, stud pitches and camber may differ: they are in its tables, girder by girder */
  const elevGroups = G => groupBy(G.girders, g => [g.pg, ...g.segs.flatMap(q => [q.s0, q.s1, q.topB, q.topT, q.D, q.tw, q.botB, q.botT, q.shape || '']), 'b', ...g.bear, 's', ...g.spl], 0.01);
  const most = gr => gr.reduce((a, b) => (b.length > a.length ? b : a))[0];   // the girder drawn: the first of the largest group
  const elevTitle = gs => `GIRDER${gs.length > 1 ? 'S' : ''} ${labsOf(gs)} ELEVATION`;
  const cpGroups = gs => groupBy(gs, g => g.cps.map(q => q.s - g.bear[0]), 1 / 192 + 1e-6), tsGroups = gs => groupBy(gs, g => g.stiff.map(s => s - g.bear[0]), 1 / 192 + 1e-6), stGroups = gs => groupBy(gs, g => g.studs.flatMap(z => [z.s0, z.s1, z.nr, z.p]), 1e-3);   // within 1/16 in; the same pitches
  /* the girders of gs with results, grouped by their camber: every value of the camber table within 0.01 in */
  const camGroups = (C, gs) => groupBy(gs.filter(g => { const r = resOf(C, g); return r && r.an; }), g => { const A = resOf(C, g).an, c = A.camber; return tenths(A.sup).flatMap(t => ['steel', 'wet', 'sd', 'ut', 'total'].map(k => (c[k] ? at(c.x, c[k], t.x) : 0))); }, 0.01);
  /* the tables of a typical elevation, { cols, rows, title }: [plate schedule, connection plate locations], [stud pitches, camber per group] */
  function typTabs(C) {
    const G = C.G, gs = C.gs, X = x => x * 12, bw = DW().bwName(G), cpG = cpGroups(gs), stG = stGroups(gs).filter(q => q[0].studs.length), a = [DW().schedOf(G, gs[0])], b = [];
    const two = t => { const o = []; t.forEach(s => { const l = o[o.length - 1]; if (l && l[0] === s) l[1]++; else o.push([s, 1]); }); return o.map(([s, n]) => (n > 1 ? `${s} (${n})` : s)); };   // plates at one station: the station once, their number after it
    const locs = (gr, f, m) => gr.flatMap(q => { const A = f(q[0]).slice().sort((x, y) => x - y).map(s => dFI(X(s - q[0].bear[0]))), L = two(A), o = []; for (let i = 0; i < Math.max(1, L.length); i += m) o.push([i ? '' : labsOf(q), i ? '' : String(A.length), L.slice(i, i + m).join(', ')]); return o; }), lc = ['GIRDER', 'NO.', 'FROM CL BRG. ABUT. 1, ALONG THE GIRDER'];
    if (gs.some(g => g.cps.length)) a.push({ cols: lc, rows: locs(cpG, g => g.cps.map(c => c.s), 6), title: `CONNECTION PLATE LOCATIONS (INTERMEDIATE ${bw}S)${gs.some(g => g.cps.some((c, i) => i && Math.abs(c.s - g.cps[i - 1].s) < 1e-6)) ? '; (2): ONE ON EACH SIDE OF THE WEB' : ''}` });
    if (gs.some(g => g.stiff.length)) a.push({ cols: lc, rows: locs(tsGroups(gs), g => g.stiff, 8), title: 'INTERMEDIATE TRANSVERSE STIFFENER LOCATIONS' });
    const nS = z => Math.floor((z.s1 - z.s0) * 12 / z.p + 1 + 1e-9) * z.nr;   // as the stud pitch table and the quantities
    groupBy(stG.map(q => q[0]), g => g.studs.flatMap(z => [z.s0, z.s1]), 1e-3).forEach(z0 => { const gq = z0.map(g => stG.find(q => q[0] === g));   // girders with the same zone limits in one table
      b.push({ cols: ['ZONE', 'FROM', 'TO', ...gq.map(q => labsOf(q))], rows: [...z0[0].studs.map((z, i) => [String(i + 1), dFI(X(z.s0)), dFI(X(z.s1)), ...gq.map(q => `${q[0].studs[i].nr} @ ${dIn(q[0].studs[i].p)}`)]), ['', '', 'STUDS PER GIRDER', ...gq.map(q => String(q[0].studs.reduce((t, z) => t + nS(z), 0)))]],
        title: 'SHEAR STUDS: STUDS PER ROW @ PITCH IN EACH ZONE' }); });
    camGroups(C, gs).forEach(q => b.push({ ...camTabs({ ...C, gi: q[0].i, one: true }, resOf(C, q[0]).an)[0], title: `CAMBER, ${labsOf(q)} (IN): DEAD LOAD DEFLECTION, WITHOUT THE VERTICAL PROFILE` }));
    return { a, b };
  }
  /* the typical elevation of the girders C.gs. C.part (paper B): 'el' the elevation alone, 'cam' the camber diagram alone; paper D: the elevation, its tables
     in rows under it and the camber diagram between them ('dr': without the tables, where they do not fit one sheet together) */
  function typElev(D, C) {
    const G = C.G, gs = C.gs, h = D.h, i0 = D.mark(), X = x => x * 12, ly = { t: D.layer('ANNO-TEXT', 7), tb: D.layer('TABL', 7), cb: D.layer('CAMB', 1) }, part = C.part;
    const cpG = cpGroups(gs), g = most(cpG), W = Math.max(X(g.bear[g.bear.length - 1] - g.bear[0]), 24 * D.k), name = String((G.P.girders[g.pg] || {}).label || '').toUpperCase() || `GIRDER ${g.pg + 1}`;
    const typ = { title: `${elevTitle(gs)} (GIRDER TYPE: ${name})`, zones: stGroups(gs).length > 1, stiff: gs.some(q => q.stiff.length), note: cpG.length > 1 || tsGroups(gs).length > 1 ? `CONNECTION PLATES${gs.some(q => q.stiff.length) ? ' AND STIFFENERS DRAWN FOR ' + g.label : ` DRAWN FOR ${labsOf(cpG.find(q => q[0] === g))}`}; EVERY GIRDER: SEE THE TABLES.` : '' };
    if (part !== 'cam') DW().elevation(G, D, g.i, { k: D.k, RS: C.RS, noSched: true, typ, ...(part === 'el' ? { noteW: 9 * D.k, compactH: 8, studRef: 'FOLLOWING' } : { vex: DW().vexFor(D.k, Math.max(...g.segs.map(s => +s.D || 0))), noteW: W }) });
    if (part === 'el') return;
    const q = typTabs(C), T = DW().table, cG = camGroups(C, gs);
    const flow = (y0, tabs) => { let x = 0, y = y0, yb = y0; tabs.forEach(t => { const i = D.mark(); let r = T(D, ly.tb, x, y, t.cols, t.rows, t.title); if (x > 0 && x + r.w > W) { D.E.length = i; x = 0; y = yb - 1.2 * h; r = T(D, ly.tb, x, y, t.cols, t.rows, t.title); } x += r.w + 5 * h; yb = Math.min(yb, r.y); }); return yb; };
    let y = part === 'cam' ? 0 : part ? D.bbox(i0)[1] - 3 * h : flow(D.bbox(i0)[1] - 3 * h, q.a) - 1.5 * h;
    if (cG.length) { const gc = most(cG), q0 = cG.find(o => o[0] === gc), mx = Math.max(1e-6, ...cG.map(o => Math.max(...resOf(C, o[0]).an.camber.total.map(Math.abs)))), vs = 1.3 * D.k / mx;
      D.text(ly.t, 0, y, h, `CAMBER DIAGRAM (ORDINATES x${f0(vs)}; VALUES FOR ${labsOf(q0)}${cG.length > 1 ? `; EVERY GIRDER: SEE THE TABLES` : ''})`);
      camPlot(D, ly, C, [gc], gc, x => X(toOwn(G, gc.i, x)), y - 2.2 * h - 1.3 * D.k, vs); y -= 2.2 * h + 1.3 * D.k + 3 * h; }
    else { D.text(ly.t, 0, y, h, 'CAMBER: RESULTS NOT CALCULATED (DRAWINGS TAB, CALCULATE RESULTS).'); y -= 3 * h; }
    if (!part) flow(y, q.b);
  }
  /* the diagrams of one girder group on the design sheets (C.A, C.name): moment, shear and dead load deflection side by side (one span), two a row
     (two spans) or one a row, each Wp wide on paper; the line types are in diagNotes. diagK: the scale at which the girder is Wp long */
  const diagCols = A => (A.sup.length <= 2 ? 3 : A.sup.length === 3 ? 2 : 1), diagWp = A => ({ 3: 9.9, 2: 15.2, 1: 29.5 }[diagCols(A)]), diagK = A => (A.x[A.x.length - 1] - A.x[0]) * 12 / diagWp(A);
  function diagRow(D, C) { const n = diagCols(C.A), g = 0.9 * D.k; let x = 0, y = 0, yb = 0;
    ['m', 'v', 'd'].forEach((part, i) => { const i0 = D.mark(); diag(D, { ...C, part, nar: true }); const b = D.bbox(i0); if (i && i % n === 0) { x = 0; y = yb - 0.5 * D.k; } D.move(i0, x - C.A.x[0] * 12, y - b[3]); yb = Math.min(yb, y - (b[3] - b[1])); x += diagWp(C.A) * D.k + g; }); }
  const diagNotes = (D, C) => diag(D, { ...C, part: 'n', nar: true });
  /* fillSheets(list, C, set): the paper D sheets of a set from the drawings of list (build's list, a sheet each) */
  function fillSheets(list, C, set) {
    const G = C.G, A = AREA('D'), SC = DW().SCALES, D2 = sheetD(X_().drawing({ prefix: 'S-', fmt: X_().fmtFtIn16, close: true, dimArrows: true }), true); DW().fills.attach(D2, 'none');
    const size = (p, k) => { p.sz = p.sz || {}; if (!p.sz[k]) { D2.E.length = 0; D2.k = k; D2.h = STX * k; runFn(D2, p.fn, p.c); const b = D2.bbox(0); p.sz[k] = isFinite(b[0]) ? [(b[2] - b[0]) / k, (b[3] - b[1]) / k] : [0, 0]; } return p.sz[k]; };
    const alone = ([w, h]) => (w <= A.aw && h <= A.ah1) || (w <= A.aw2 && h <= A.ah);
    // the scales of a part: from the largest at which it fits a sheet, down to the cap; none: it fits at no scale
    const scales = (p, kmin, cap, aw) => { const L = SC.filter(k => k >= kmin); let a = 0, b = L.length; while (a < b) { const m = (a + b) >> 1, z = size(p, L[m]); if (alone(z) || (aw && z[0] <= aw && z[1] <= A.ah1)) b = m; else a = m + 1; } return L.filter((k, i) => i === a || (i > a && k <= cap)); };
    const place = (sz, gap) => { const e = 1e-6, n = sz.map((_, i) => i);
      const at0 = (x, y, w, h, P) => x + w <= A.aw + e && y + h <= (x + w <= A.aw2 + e ? A.ah : A.ah1) + e && P.every(q => x >= q[0] + q[2] + gap - e || x + w + gap <= q[0] + e || y >= q[1] + q[3] + gap - e || y + h + gap <= q[1] + e);
      for (const ord of [n, [...n].sort((a, b) => sz[b][1] - sz[a][1]), [...n].sort((a, b) => sz[b][0] - sz[a][0]), [...n].sort((a, b) => sz[b][0] * sz[b][1] - sz[a][0] * sz[a][1])]) { const P = [], pos = []; let ok = true;
        for (const i of ord) { const [w, h] = sz[i], xs = [0, ...P.map(q => q[0] + q[2] + gap)].sort((a, b) => a - b), ys = [0, ...P.map(q => q[1] + q[3] + gap)].sort((a, b) => a - b); let f = null;
          for (const y of ys) { const x = xs.find(v => at0(v, y, w, h, P)); if (x != null) { f = [x, y]; break; } }
          if (!f) { ok = false; break; } pos[i] = f; P.push([...f, w, h]); }
        if (ok) return pos; }
      return null; };
    const fit = parts => { const ix = parts.map(() => 0); if (parts.some(p => !p.ks.length)) return null;
      for (;;) { const ks = parts.map((p, i) => p.ks[ix[i]]), sz = parts.map((p, i) => size(p, ks[i]));
        if (sz.reduce((a, q) => a + q[0] * q[1], 0) <= A.aw * A.ah1 + A.aw2 * (A.ah - A.ah1)) for (const gap of [1.5, 1.1, 0.75]) { const pos = place(sz, gap); if (!pos) continue;
          const R = lo => Math.max(0, ...pos.map((q, i) => (q[1] + sz[i][1] > lo ? q[0] + sz[i][0] : 0))), dx = Math.max(0, Math.min((A.aw - R(-1)) / 2, R(A.ah1) ? A.aw2 - R(A.ah1) : Infinity));   // centered, clear of the title block
          return { parts, ks, pos: pos.map(q => [q[0] + dx, q[1]]) }; }
        let j = -1, m = 0; parts.forEach((p, i) => { if (ix[i] + 1 < p.ks.length && sz[i][0] * sz[i][1] > m) { m = sz[i][0] * sz[i][1]; j = i; } }); if (j < 0) return null; ix[j]++; } };
    /* the units of a drawing S of the list */
    const P1 = (fn, c, ks) => ({ fn, c: { ...C, ...(c || {}) }, ks: ks || [1] }), tab = t => P1((D, c) => blockDraw(D, { t: 'table', ...t }, 0, 0)), pages = tabs => tabs.flatMap(t => blockPages([{ t: 'table', ...t }], A.aw, A.ah1).map(q => P1(pageFn(q))));   // each table a part (one taller than a sheet: more)
    const pt = (fn, c, kmin, cap, aw) => { const p = P1(fn, c); p.ks = scales(p, kmin, cap || 0, aw); return p; };
    // a drawing with its tables that fits at no scale: f() = [the drawing alone, its tables], the tables each a part, or together in columns where that takes fewer sheets
    const orParts = (p, f) => { if (p.ks.length) return [p]; const [d, tabs] = f(), a = [d, ...pages(tabs)], b = [d, ...blockPages(tabs.map(t => ({ t: 'table', ...t })), A.aw, A.ah1).map(q => P1(pageFn(q)))], n = parts => pack([{ parts }]).length; return n(b) < n(a) ? b : a; };
    const unitsOf = S => { const id = S.id, U = (parts, o) => [{ id, ids: S.ids || [id], title: S.title, parts: parts.filter(p => size(p, p.ks[0] || 1200)[0] > 0), S, ...(o || {}) }], cap = CAPS[id.replace(/\d.*$/, '')];
      if (/^gelev/.test(id)) return [];
      if (id === 'elev') return elevGroups(G).map((gs, i) => ({ id: i ? `gelev${gs[0].i + 1}` : 'elev', ids: [...(i ? [] : ['elev']), ...gs.map(g => `gelev${g.i + 1}`)], title: `${elevTitle(gs)} AND CAMBER`, S, parts: orParts(pt(typElev, { gs }, 24), () => { const q = typTabs({ ...C, gs }); return [pt(typElev, { gs, part: 'dr' }, 24), [...q.a, ...q.b]]; }) }));
      if (id === 'plan') return U(orParts(pt(S.fn, S.c, 48), () => [pt((D_, C_) => DW().plan(G, D_, { k: D_.k, RS: C.RS, noTables: true }), {}, 48), planBlocks(G)]));
      if (id === 'erect') return U(orParts(pt(S.fn, S.c, 48), () => { D2.E.length = 0; D2.k = 48; D2.h = STX * 48; return [pt(erect, { noTables: true }, 48), erect(D2, C).tabs]; }));
      if (id === 'sec') return U([pt(section, { bare: true }, 12, 0, A.aw + WIDE)], { title: 'TYPICAL SECTION' });
      if (/^tgir/.test(id)) return S.V.secs.flatMap(q => U([pt(S.fn, { V: S.V, q }, 6, cap)]));   // each section by itself: as many as fit go under the typical section
      if (id === 'sc') return U([pt(S.fn, { ...S.c, noTable: true, tabRef: /^GIRDERS? .* ELEVATION/ }, 3, cap)]);
      if (id === 'oh') return U([pt(S.fn, { ...S.c, wrap: true }, 4, cap)]);
      if (id === 'bs') return (G.sup.length > 2 ? ['A', 'B'] : ['A']).filter(ty => G.stf.bearing.types[ty]).flatMap(ty => U([pt(bs, { ty, only: 'main' }, 4, cap), pt(bs, { ty, only: 'end' }, 4)]));
      if (id === 'jack') return U(orParts(pt(S.fn, S.c, 4, 12), () => [pt(S.fn, { ...S.c, part: 'v' }, 4, 12), [jackNotes(C), jackTab(C)]]));   // SBJACK
      if (id === 'cf' && G.cf.dia) return U([...(cfGroups(C.P) || [null]).map((q, i) => pt(cf, { part: 'el', ...(q ? { cfg: i } : {}) }, 8, 16)), ...'ABCD'.split('').map(x => pt(cf, { part: 'det', only: x }, 16))]);
      if (id === 'std') { const n = std(D2, { ...C, det: 0 }), one = [...Array(n + 1)].map((_, i) => ({ id, ids: [id], title: i ? 'STANDARD DETAILS' : 'STAGING NOTES', S, parts: [pt(std, { det: i }, 6, cap)] })); return [...one.slice(1), one[0]]; }   // each standard detail by itself, the staging notes last
      if (S.V) return U([...S.V.secs.map(q => pt(D_ => gsecViews(D_, { ...S.V, secs: [q] }), {}, 4, cap)), ...S.bl.map(b => P1((D_) => blockDraw(D_, b, 0, 0)))], { title: S.title.replace(/ \(1 OF \d+\)$/, '') });
      if (S.grp) return [];   // the second and later pages of a split drawing (the girder section's tables)
      if (S.c.A) return U([P1(diagRow, S.c, [diagK(S.c.A)])]);
      const tb = { reac: () => [reacTab(C)], summ: () => [summTab(C)], fat: () => fatTabs(C) }[id]; if (tb) { const p = P1(S.fn, S.c); return U(alone(size(p, 1)) ? [p] : pages(tb())); }
      return U([pt(S.fn, S.c, S.kmin || 1, cap)]); };
    const title = us => { const dg = us.filter(u => u.S && u.S.c.A), T = us.map(u => (dg.includes(u) ? `ANALYSIS DIAGRAMS ${labsOf(dg.flatMap(q => q.S.c.gs).sort((a, b) => a.i - b.i))}` : u.title)); return [...new Set(T)].join('; '); };
    const seen = new Map(), sheetOf = q => { const id0 = q.us[0].id, n = (seen.get(id0) || 0) + 1; seen.set(id0, n); const o = { id: n > 1 ? `${id0}p${n}` : id0, ids: [...new Set(q.us.flatMap(u => u.ids))], title: title(q.us) };
      if (!q.R) return { ...o, fn: q.us[0].parts[0].fn, c: q.us[0].parts[0].c, kmin: q.us[0].S.kmin || 1 };   // fits at no scale: sheet() marks it
      const R = q.R, K = Math.max(1, ...R.ks.filter(k => SC.includes(k)));
      return { ...o, c: C, kmin: K, place: true, fn: D => { const k0 = D.k, h0 = D.h; R.parts.forEach((p, i) => { const i0 = D.mark(); D.k = R.ks[i]; D.h = STX * D.k; const ks = D.k; runFn(D, p.fn, p.c); D.k = k0; D.h = h0; scaleEnts(D, i0, k0 / ks); const b = D.bbox(i0); if (isFinite(b[0])) D.move(i0, R.pos[i][0] * k0 - b[0], -R.pos[i][1] * k0 - b[3]); }); } }; };
    const pack = (units, tail) => { tail = tail || []; const out = [], put = u => { for (const q of out) { if (!q.R) continue; const P0 = [...q.us.flatMap(v => v.parts), ...u.parts], R = fit([...P0, ...tail]); if (R) { q.R = R; q.us.push(u); return; } }
        const R = fit([...u.parts, ...tail]) || fit(u.parts); if (R) out.push({ us: [u], R }); else if (u.parts.length > 1) u.parts.forEach(p => put({ ...u, parts: [p] })); else out.push({ us: [u] }); };
      units.filter(u => u.parts.length).forEach(put); return out; };
    /* SBTYP (2026-12-29, engineer: the typical section "is most important to me ... on the full size sheet it should be larger"): the typical section at
       the largest scale at which it fits the sheet's width inside the border (WIDE), centered at the top; under it, centered left of or over the title
       block, the typical girder sections side by side at one scale (the largest of the list down to the cap that fits); those that do not fit on the next sheets */
    const under = (p0, ps) => { const k0 = p0.ks[0], [w0, h0] = size(p0, k0); for (const k of SC.filter(q => ps.every(p => p.ks.includes(q)))) { const sz = ps.map(p => size(p, k)), w = sz.reduce((a, q) => a + q[0] + 1.2, -1.2), hm = Math.max(...sz.map(q => q[1]));
        const y1 = h0 + 0.7, lim = y1 + hm <= A.ah1 ? [A.aw, A.ah1] : [A.aw2, A.ah]; if (w > lim[0] || y1 + hm > lim[1]) continue;
        const sp = lim[1] - y1 - hm, y0 = Math.min(0.5, sp / 4), y2 = y0 + y1 + Math.min(1, sp / 3); let x = (lim[0] - w) / 2; const pos = [[(A.aw - w0) / 2, y0]]; sz.forEach(q => { pos.push([x, y2]); x += q[0] + 1.2; }); return { parts: [p0, ...ps], ks: [k0, ...ps.map(() => k)], pos }; } return null; };
    const secPack = us => { const s = us.find(u => u.id === 'sec'), g = us.filter(u => u !== s); if (!s || !s.parts[0].ks.length) return pack(us); const p0 = s.parts[0], w0 = size(p0, p0.ks[0])[0];
      for (let n = g.length; n > 0; n--) { const R = under(p0, g.slice(0, n).flatMap(u => u.parts)); if (R) return [{ us: [s, ...g.slice(0, n)], R }, ...pack(g.slice(n))]; }
      return [{ us: [s], R: { parts: [p0], ks: [p0.ks[0]], pos: [[(A.aw - w0) / 2, Math.max(0, Math.min(1.5, (A.ah1 - size(p0, p0.ks[0])[1]) / 3))]] } }, ...pack(g)]; };
    const mine = list.filter(S => S.id !== 'cover' && setOf(S.id) === set), fam = S => FAM.findIndex(r => r.test(S.id)), txt = S => /^(summ|fat)/.test(S.id);   // the design set's two short tables: on its cover
    const body = FAM.flatMap((_, i) => { const l = mine.filter(S => !txt(S) && fam(S) === i), dg = l.find(S => S.c.A && S.c.A.pl) || l.find(S => S.c.A); return i === 3 ? secPack(l.flatMap(unitsOf)) : pack(l.flatMap(unitsOf), dg && [P1(diagNotes, dg.c)]); }).map(sheetOf);   // the line types and notes on every sheet of diagrams
    { const n = new Map(), m = new Map(); body.forEach(q => n.set(q.title, (n.get(q.title) || 0) + 1)); body.forEach(q => { const t = q.title; if (n.get(t) > 1) { m.set(t, (m.get(t) || 0) + 1); q.title = `${t} (${m.get(t)} OF ${n.get(t)})`; } }); }   // a drawing set on several sheets: numbered
    // the cover last: its index lists every sheet; the general notes and quantities (design set: the check summary and fatigue) on it, or after it
    const cv = list.find(S => S.id === 'cover'), extra = set === 'P' ? secBlocks(G, C.RS).map(b => ({ id: 'notes', ids: ['notes'], title: 'GENERAL NOTES AND QUANTITIES', S: cv, parts: [P1(D_ => blockDraw(D_, b, 0, 0))] })) : mine.filter(txt).flatMap(unitsOf);
    let T = [cv.title], front = null;
    for (let n = 0; n < 8; n++) { seen.clear(); front = pack([{ id: 'cover', ids: ['cover'], title: cv.title, S: cv, parts: [P1(cover, { list: [...T, ...body.map(q => q.title)] })] }, ...extra]).map(sheetOf);
      const t = front.map(q => q.title), same = t.join('|') === T.join('|'); T = t; if (same) break; }
    return [...front, ...body];
  }
  function ulTitles(D, i0) { const n = D.E.length, F = DW().fit; for (let i = i0; i < n; i++) { const e = D.E[i];
    if (e.t !== 'TEXT' || !/ANNO-TEXT$/.test(e.l) || e.rot || !(e.hh >= 1.25 * D.h - 1e-9)) continue;
    const w = F.txW(e.s, e.hh), x0 = e.pts[0][0] - (e.j === 1 ? w / 2 : e.j === 2 ? w : 0), y = e.pts[0][1] - 0.22 * e.hh; D.line(e.l, x0, y, x0 + w, y); } }
  /* one sheet: the smallest plot scale (not below S.kmin) at which the drawing fits the drawing area; the drawing placed at the top of the
     sheet at x offset ox, centered in the width it fits; border, inner border and title block at the plot scale */
  function sheet(D, S, ox, C) {
    const [pw, ph] = PAPER[S.paper] || PAPER.D, A0 = AREA(S.paper), A = S.wide ? { ...A0, aw: A0.aw + WIDE, ah1: A0.ah1 + 0.15, ah: A0.ah + 0.15 } : A0, mL = S.wide ? 1.25 - WIDE / 2 : 1.25, i0 = D.mark(), SC = DW().SCALES; let k = null, b = null, wide = true;
    const fits = (w, h) => (w <= A.aw && h <= A.ah1) ? 1 : (w <= A.aw2 && h <= A.ah) ? 2 : 0;
    for (const kk of S.place ? [S.kmin] : SC) { if (kk < (S.kmin || 1) || (S.kAt && kk < S.kAt)) continue; D.E.length = i0; D.k = kk; D.h = (S.txt || (S.paper === 'B' ? TXB : STX)) * kk; runFn(D, S.fn, S.c); ulTitles(D, i0); b = D.bbox(i0); if (!isFinite(b[0])) b = [0, 0, 0, 0]; const f = S.place ? 1 : fits((b[2] - b[0]) / kk, (b[3] - b[1]) / kk); if (f) { k = kk; wide = f === 1; break; } }
    const over = !k; if (!k) k = D.k; if (S.place) b = [0, b[1], A.aw * k, 0];   // SBSET: arranged by fillSheets: its origin at the drawing area's top left
    const W = pw * k, H = ph * k, wA = (wide ? A.aw : A.aw2) * k, dx = over ? 0 : Math.max(0, (wA - (b[2] - b[0])) / 2);
    D.move(i0, ox + mL * k + dx - b[0], H - (S.wide ? 0.85 * k + (over || !wide ? 0 : Math.max(0, 0.6 * (A.ah1 * k - (b[3] - b[1])))) : k) - b[3]); const iC = D.mark();
    const pj = C.P.project || {}, tb = D.layer('TBLK', 7), bd = D.layer('BRDR', 7), pB = S.paper === 'B', u = pB ? 0.55 : 1;   // u: paper B's sizes against D's
    if (!S.half) X_().sheetBorder(D, bd, ox, W, H, k); D.rect(bd, ox + 0.75 * k, 0.5 * k, ox + W - 0.5 * k, H - 0.5 * k);   // SBPS-1: outer border 0.25 in inside the paper edge; SBPS-4: none on the half-size print (the inner border frames it)
    const x1 = ox + W - 0.5 * k, y0 = 0.5 * k, tw = TBW(S.paper) * k, th = TBH2(S.paper) * k, x0 = x1 - tw, bh = 0.55 * u * k, lc = x0 + 2.3 * u * k;
    D.line(tb, x0, y0, x0, y0 + th); D.line(tb, x0, y0 + th, x1, y0 + th); D.line(tb, x0, y0 + bh, x1, y0 + bh); D.line(tb, lc, y0 + bh, lc, y0 + th);
    const T = (x, y, hh, t, j) => D.text(tb, x, y, hh * u * k, String(t).toUpperCase(), j || 0), UL = (x, y, hh, t) => { T(x, y, hh, t); D.line(tb, x, y - 0.035 * u * k, x + X_().str(t).length * 0.9 * hh * u * k, y - 0.035 * u * k); };
    // left column: DESIGNED BY, CHECKED BY, DATE (labels underlined, as the MassDOT title block)
    [['DESIGNED BY', pj.designer || '-'], ['CHECKED BY', pj.checker || '-'], ['DATE', C.date]].forEach(([lb, v], i) => { const yy = y0 + th - (0.32 + i * 0.68) * u * k;
      UL(x0 + 0.15 * u * k, yy, 0.09, lb); T(x0 + 0.15 * u * k, yy - 0.24 * u * k, 0.11, wrapLines(String(v).toUpperCase(), 0.11 * u * k, 2.0 * u * k)[0]); });
    // middle: project, sheet title, scale
    const mx = (lc + x1) / 2, mw = x1 - lc - 0.3 * u * k, fitH = (t, hh) => { let q = hh; while (q > 0.07 && tWs(t, q * u * k) > mw) q -= 0.01; return q; };
    const pn = String(pj.name || '').toUpperCase(), ti = String(S.title).toUpperCase(), sc0 = (D.E.slice(i0, iC).some(e => e.t === 'TEXT' && (/^VERTICAL SCALE EXAGGERATED/.test(e.s) || (/^SCALE: /.test(e.s) && e.s !== `SCALE: ${scaleName(k)}`))) ? 'AS NOTED' : S.place && !D.E.slice(i0, iC).some(e => e.t === 'TEXT' && /^(HORIZONTAL )?SCALE: /.test(e.s)) ? 'NONE' : scaleName(k)); const sc = sc0 + (S.half && sc0 !== 'NONE' ? ' (HALF SIZE)' : '');   // VEXEL: a view with an exaggerated vertical scale: AS NOTED (both scales under its title); DIADET: so does a view titled with a scale other than the sheet's
    if (pn) T(mx, y0 + th - 0.42 * u * k, fitH(pn, 0.16), pn, 1);
    if (!S.place) T(mx, y0 + bh + 0.92 * u * k, fitH(ti, 0.2), ti, 1);
    else { let hh = 0.2, TL = [ti]; for (; hh > 0.125; hh -= 0.01) { TL = wrapLines(ti, hh * u * k, mw); if (TL.length <= (hh > 0.16 ? 1 : 3)) break; }   // SBSET: a sheet of several drawings: its title in up to 3 lines
      TL.forEach((q, i) => T(mx, y0 + bh + (0.92 + ((TL.length - 1) / 2 - i) * 1.5 * hh) * u * k, hh, q, 1)); }
    T(mx - 0.08 * u * k, y0 + bh + 0.32 * u * k, 0.11, 'SCALE:', 2); T(mx, y0 + bh + 0.32 * u * k, 0.11, sc);
    // bottom band: SHEET n OF N SHEETS, project number
    const yb = y0 + 0.17 * u * k; T(x0 + 0.15 * u * k, yb, 0.2, C.o.set === 'D' ? `DESIGN SHEET ${S.n} OF ${S.of}` : `SHEET ${S.n} OF ${S.of} SHEETS`);
    if (pj.number) T(x1 - 0.15 * u * k, yb, 0.14, `PROJECT NO. ${pj.number}`, 2);
    const foot = `GENERATED BY STEEL BRIDGE DESIGN ${C.date}. FULL-SIZE GEOMETRY IN INCHES; PLOT THIS SHEET AT ${k === 1 ? 'FULL SIZE' : '1:' + k} (${scaleName(k)}).`
      + (S.half ? ` HALF-SIZE PRINT ON 11 X 17: THE SCALES SHOWN ARE FOR THE FULL-SIZE ${pw} X ${ph} SHEET; THIS PRINT IS AT 1:${2 * k}.` : '');   // SBPS-3: half-size print (opt.half)
    const L = wrapLines(foot, 0.07 * k, x0 - ox - 1.2 * k); L.forEach((t, i) => D.text(tb, ox + 0.9 * k, 0.6 * k + (L.length - 1 - i) * 0.11 * k, 0.07 * k, t));
    return { n: S.n, title: S.title, id: S.id, ids: S.ids || [S.id], k, W, H, ox, i0, iC, i1: D.mark(), over, paper: S.paper, tb: [x0, y0, x1, y0 + th] };
  }

  /* build(G, RS, opt): the sheet set of model G (SBDDrawings.model) with the results RS (results(); null: the sheets that need them are
     listed as not generated). opt: { paper: 'D' | 'B', date ('YYYY-MM-DD', default today), prefix ('S-'), only: [ids], fill (SFIL: a section fill mode
     in place of the project's drawings.fill), half (a half-size print:
     the SCALE cell says "(HALF SIZE)", the footer gives the print's scale 1:2k and the outer border is left out (SBPS-4); the Drawings tab's Print buttons on paper D, SBPS-3) }.
     Returns { D, sheets: [{ n, id, title, k, W, H, ox, i0, iC (title block start), i1, over }], miss: [[what, why]], Q (quantities) } */
  /* CAD-2 (2026-12-12): the section symbols' texts (DW().bubble placeholders): the sections numbered 1, 2, 3 ... in sheet order by their
     first symbol (Bridge Manual Part I 4.2.1.1); in a bubble's lower half the sheet of the other end (a cut: the sheet the section is
     drawn on; a title: the sheet it is cut on), "-" where that is this sheet or there is none. Every sheet's entities are D.E[i0, i1). */
  function secNumbers(D, sheets) { const tags = [], num = new Map(), at = { cut: new Map(), title: new Map() };
    sheets.forEach(s => { for (let i = s.i0; i < s.i1; i++) { const e = D.E[i]; if (e.sec) tags.push([e, s.n]); } });
    tags.forEach(([e, n]) => { const k = e.sec.key; if (!num.has(k)) num.set(k, num.size + 1); if (!at[e.sec.role].has(k)) at[e.sec.role].set(k, n); });
    tags.forEach(([e, n]) => { const k = e.sec.key, o = at[e.sec.role === 'cut' ? 'title' : 'cut'].get(k); e.s = e.sec.part === 'n' ? String(num.get(k)) : o == null || o === n ? '-' : String(o); }); }
  function build(G, RS, opt) {
    opt = opt || {}; PAPD = opt.paper !== 'B'; const P = G.P, D = sheetD(X_().drawing({ prefix: opt.prefix == null ? 'S-' : opt.prefix, fmt: X_().fmtFtIn16, close: true, dimArrows: true, font: 'romans' }), opt.paper !== 'B');   // MDSTY (2026-12-10): the DXF text style in RomanS (the MassDOT bridge text font);   // DIM16; LDRA (2026-12-02): arrowheads on the dimensions (2026-11-30): dimensions to 1/16 in, runs that do not add up flagged
    DW().fills.attach(D, opt.fill || DW().fills.modeOf(P));   // SFIL: the section fills of the project's setting (opt.fill: a mode in its place)
    const FS = fn => (D_, C_) => DW().fills.scope(D_, () => fn(D_, C_));   // SFIL: a detail drawn in a fill scope
    const C = { G, RS, P, o: opt, list: [], miss: [], date: opt.date || new Date().toISOString().slice(0, 10) }, list = [], skip = (w, why) => C.miss.push([w, why]);
    const add = (id, title, fn, c, kmin, grp, kOf) => list.push({ id, title, fn, c: { ...C, ...(c || {}) }, kmin, grp, kOf });   // SBTXT: grp (the sheets of a split drawing, for opt.only), kOf (at the scale of that sheet)
    const NOR = 'RESULTS NOT CALCULATED (DRAWINGS TAB: CALCULATE RESULTS)', anOk = pg => RS && RS.pg[pg] && RS.pg[pg].an;
    add('cover', 'COVER AND SHEET INDEX', cover, {}, 1);
    const B = opt.paper === 'B', [pwB, phB] = PAPER.B, awB = pwB - 2.25, ahB = AREA_H('B');   // SBTB: 7.75 in   // SBTXT: paper B, the plan and the section on numbered sheets (see blockPages)
    const addSplit = (id, title, fn, kmin, pages) => { const n = pages.length + 1; add(id, `${title} (1 OF ${n})`, fn, { split: true }, kmin, id);
      pages.forEach((items, i) => add(`${id}${i + 2}`, `${title} (${i + 2} OF ${n})`, pageFn(items), {}, kmin, id, id)); };
    if (B) addSplit('plan', 'FRAMING PLAN', (D_, C_) => DW().plan(G, D_, { k: D_.k, RS, noTables: true }), 48, blockPages(planBlocks(G), awB, ahB));
    else add('plan', 'FRAMING PLAN', planD(G, RS), {}, 48);
    /* SBELB (2026-12-04, engineer: on 11 x 17 "the girder elevation views are all screwed up. Please review all the sheets"): on paper B a
       sheet whose text and tables (the same size on paper at every scale) are taller or wider than the drawing area fitted no scale of the
       list and fell to 1" = 100'-0", its drawing shrunk to a sliver under full-size text (the elevation of a 55 ft span 0.55 in long). On B
       such sheets are split as SBTXT splits the plan and the section, numbered "(1 OF n)": the drawing alone on the first at the smallest
       scale of the list at which it fits, the rest on the sheets after it at the same scale (the plotted graphics) or as tables in columns
       (blockPages). A sheet that fits stays one sheet. Paper D unchanged. fitK: the scale at which fn fits paper B's drawing area (null: none). */
    const coverFits = c => { const D2 = sheetD(X_().drawing({ prefix: 'S-', fmt: X_().fmtFtIn16, close: true, dimArrows: true }), !B); D2.k = 1; D2.h = TXB; runFn(D2, cover, c); const b = D2.bbox(0); return b[2] - b[0] <= awB && b[3] - b[1] <= ahB; };   // CAD-5
    const fitK = (fn, c, kmin, A) => { const D2 = sheetD(X_().drawing({ prefix: 'S-', fmt: X_().fmtFtIn16, close: true, dimArrows: true }), !B), [fw, fh] = A || [awB, ahB];   // GSALL: A, another drawing area (paper D's)
      for (const k of DW().SCALES) { if (k < kmin) continue; D2.E.length = 0; D2.k = k; D2.h = (B ? TXB : STX) * k; runFn(D2, fn, { ...C, ...c }); const b = D2.bbox(0); if (!isFinite(b[0]) || ((b[2] - b[0]) / k <= fw && (b[3] - b[1]) / k <= fh)) return k; } return null; };
    const addParts = (id, title, parts, kmin) => { const n = parts.length; parts.forEach((q, i) => add(i ? `${id}p${i + 1}` : id, n > 1 ? `${title} (${i + 1} OF ${n})` : title, q.fn, q.c, kmin, id, i ? id : undefined)); };
    const tabFn = tabs => tabs.length ? blockPages(tabs.map(q => ({ t: 'table', ...q })), awB, ahB).map(pg => ({ fn: pageFn(pg), c: {} })) : [];
    if (B) { const D2 = sheetD(X_().drawing({ prefix: 'S-', fmt: X_().fmtFtIn16, close: true, dimArrows: true })); D2.k = 48; D2.h = TXB * 48;   // the erection tables (erect's data)
      addParts('erect', 'ERECTION DIAGRAM AND GIRDER LAYOUT', [{ fn: erect, c: { noTables: true } }, ...tabFn(erect(D2, C).tabs)], 48); }
    else add('erect', 'ERECTION DIAGRAM AND GIRDER LAYOUT', erect, {}, 48);
    // paper B: the elevation with its plate schedule where they fit together (else the schedule after it), the moment envelope and camber diagram, the tables
    const elevB = (id, title, c) => { const g = G.girders[c.gi], r = resOf(C, g), A = r && r.an, noSched = !fitK(elev, { ...c, part: 'el' }, 48);
      addParts(id, title, [{ fn: elev, c: { ...c, part: 'el', noSched } }, ...(A ? [{ fn: elev, c: { ...c, part: 'gr' } }] : []), ...tabFn([...(noSched ? [DW().schedOf(G, g)] : []), ...(A ? camTabs({ ...C, ...c }, A) : [])])], 48); };
    /* MDSTY phase 3 (2026-12-10): paper D, the girder elevations at 1/2" = 1'-0" or the next smaller scale of the list that fits (before:
       not larger than 1/4" = 1'-0", a span of 60 ft drawn 15 in long on a 34 in sheet). The same text size on paper at every scale. Paper B as before */
    const kEl = 24;
    if (B && opt.set) elevGroups(G).forEach((gs, i) => { const c = { gs }, q = typTabs({ ...C, ...c });   // SBSET: paper B, one typical elevation for the girders alike, its tables after it
      addParts(i ? `gelev${gs[0].i + 1}` : 'elev', `${elevTitle(gs)} AND CAMBER`, [{ fn: typElev, c: { ...c, part: 'el' } }, ...(camGroups(C, gs).length ? [{ fn: typElev, c: { ...c, part: 'cam' } }] : []), ...tabFn([...q.a, ...q.b])], 48); });
    else if (B) elevB('elev', 'GIRDER ELEVATION AND CAMBER', { gi: 0, one: false }); else add('elev', 'GIRDER ELEVATION AND CAMBER', elev, { gi: 0, one: false }, kEl);
    if (!(B && opt.set)) G.girders.forEach(g => { if (B) elevB(`gelev${g.i + 1}`, `GIRDER ${g.label} ELEVATION`, { gi: g.i, one: true }); else add(`gelev${g.i + 1}`, `GIRDER ${g.label} ELEVATION`, elev, { gi: g.i, one: true }, kEl); });
    /* CAD-5 (2026-12-13): paper B, where the section with its callouts fits no scale (0.125 in text; up to 8 callouts in rows over the deck),
       the callouts numbered on the section and their texts as keyed notes first on the section's second sheet */
    /* SBTYP (2026-12-29, engineer: "the typical section is most important to me, on the smaller 11x17, that should be fill page with the callouts fully
       expanded no (#)"): the plan set: the typical section alone, as wide as the page (WIDE), every callout written out (keyed only where it fits no
       scale of the list so); then each typical girder section on a sheet of its own; then the general notes and quantities. Paper D: see fillSheets (under) */
    if (opt.set === 'P') { const keyed = B && !fitK(section, { bare: true }, 12, [awB + WIDE, ahB + 0.3]), types = [...new Set(G.girders.map(g => g.pg))], VT = types.map(pg => { try { return gtypData(C, pg); } catch (e) { skip('TYPICAL GIRDER SECTION', str(e.message).toUpperCase().slice(0, 80)); return null; } });
      if (keyed) addSec(); else { add('sec', 'TYPICAL SECTION', section, { bare: true }, 12); list[list.length - 1].wide = B; }
      VT.forEach((V, i) => { if (!V) return; const id = `tgir${types[i]}`, t = `TYPICAL GIRDER SECTION${types.length > 1 ? (B ? `, ${V.pl.gs}` : 'S') : ''}`;
        if (B) { const n0 = list.length; addParts(id, t, V.secs.map(q => ({ fn: FS(gtyp), c: { V, q } })), 4); list.slice(n0).forEach(S => { S.wide = true; }); } else { add(id, t, FS(gtyp), { V, q: V.secs[0] }, 4); list[list.length - 1].V = V; } });
      if (B && !keyed) addParts('notes', 'GENERAL NOTES AND QUANTITIES', blockPages(secBlocks(G, RS), awB, ahB).map(q => ({ fn: pageFn(q), c: {} })), 1); }
    else if (B) addSec(); else add('sec', 'TYPICAL SECTION AND NOTES', section, { below: true }, 12);
    function addSec() { const keyed = !fitK(section, { split: true }, 12), kn = [];
      if (keyed) { const D2 = sheetD(X_().drawing({ prefix: 'S-', fmt: X_().fmtFtIn16, close: true, dimArrows: true }), false); D2.k = 48; D2.h = TXB * 48; runFn(D2, section, { ...C, split: true, keyed: true, keyedOut: kn }); }
      const kb = kn.length ? [{ t: 'notes', title: 'KEYED NOTES (TYPICAL SECTION)', lines: kn, wc: 90 }] : [];
      addSplit('sec', 'TYPICAL SECTION AND NOTES', keyed ? (D_, C_) => section(D_, { ...C_, keyed: true }) : section, 12, blockPages([...kb, ...secBlocks(G, RS)], awB, ahB)); }
    // GSEC (2026-12-01, engineer request): the girder section and its loads, one sheet per girder type in use (its design line); the load
    // tables beside the sections on paper D where they fit, else (and on paper B) each section on a sheet of its own and the tables on the sheets after them
    [...new Set(G.girders.map(g => g.pg))].forEach(pg => { const gt = P.girders[pg], title = `GIRDER SECTION AND LOADS, ${str(gt.label || gt.id).toUpperCase()}`, id = `gsec${pg}`;
      let V; try { V = gsecData(P, pg, RS); } catch (e) { skip(title, str(e.message).toUpperCase().slice(0, 80)); return; }
      const bl = gsecBlocks(V, opt.set), [pw, ph] = PAPER[B ? 'B' : 'D'], aw = pw - 2.25, ah = AREA_H(B ? 'B' : 'D');
      /* GSALL (2026-12-08): with every distinct plate set drawn there can be more sections: paper D keeps one sheet only where the sections and
         the tables fit it together at a scale of the list; else the sections on sheets of their own, as many on a sheet (left to right in rows,
         in order) as fit paper D, then the tables (before GSALL: one section a sheet). Paper B as before: one section a sheet, then the tables. */
      const one = D_ => { const b = gsecViews(D_, V); gsecCols(D_, bl, b[2] + 6 * D_.h, b[3], (ah - 0.3) * D_.k); };
      if (!B && opt.set) { add(id, title, one, {}, 4); Object.assign(list[list.length - 1], { V, bl }); }   // SBSET: arranged by fillSheets
      else if (!B && gsecColsW(bl, ah - 0.3) <= aw - 14 && fitK(one, {}, 4, [aw, ah])) add(id, title, one, {}, 4);
      else { const grp = []; V.secs.forEach(q => { const last = grp[grp.length - 1];
          if (!B && last && fitK(D_ => gsecViews(D_, { ...V, secs: [...last, q] }, aw * D_.k), {}, 4, [aw, ah])) last.push(q); else grp.push([q]); });
        const pages = blockPages(bl, aw, ah), parts = [...grp.map(sq => D_ => gsecViews(D_, { ...V, secs: sq }, B ? 0 : aw * D_.k)), ...pages.map(pageFn)], n = parts.length;   // the sections, then the tables
        parts.forEach((fn, i) => add(i ? `${id}${i + 1}` : id, `${title} (${i + 1} OF ${n})`, fn, {}, 4, id, i ? id : undefined)); } });
    if (G.splices.length) {
      if (!RS) skip('FIELD SPLICE', NOR);
      else RS.pgs.forEach(pg => { const r = RS.pg[pg], L = (r.spl && r.spl.list) || [], ln = linesOf(G, pg);
        if (!r.spl) { skip(`FIELD SPLICES ${ln.join(', ')}`, str(r.err.spl || r.err.an || 'NOT DESIGNED').toUpperCase()); return; }
        L.forEach((s, k) => { const id = `spl${pg}_${k}`, title = `FIELD SPLICE FS${k + 1} (${ln.join(', ')})`, c = { R: s.R, name: `FS${k + 1} AT ${f2(s.x)} FT`, lines: `GIRDERS ${ln.join(', ')}`, B };
          if (s.R && s.R.fl && !(s.R.errors && s.R.errors.length)) { if (B) { const pts = [...(fitK(FS(splice), c, 3) <= 24 ? [undefined] : ['pl', 'el']), ...(fitK(FS(splice), { ...c, part: 'det' }, 1) ? ['det'] : ['detA', 'detB'])];   // CAD-5: the two details on two sheets where one does not fit   // SBELB: paper B, plans and elevation on two sheets; SPLDET: the details on the last
              pts.forEach((part, i) => add(i ? `${id}p${i + 1}` : id, `${title} (${i + 1} OF ${pts.length})`, FS(splice), { ...c, part }, /^det/.test(part || '') ? 1 : 3, id)); }
            else add(id, title, FS(splice), c, 3); }
          else skip(`FIELD SPLICE FS${k + 1} (${ln.join(', ')})`, str((s.R && s.R.errors || []).join(' ') || 'NOT DESIGNED').toUpperCase().slice(0, 80)); }); });
    } else skip('FIELD SPLICE', 'NO FIELD SPLICES IN THE FRAMING');
    if (!RS) skip('ANALYSIS DIAGRAMS', NOR);
    else { const seen = {}; lineGroups(C).forEach(gs => { const pg = gs[0].pg, ln = [labsOf(gs)], ext = gs[0].ext, A = (resOf(C, gs[0]) || {}).an, id = `diag${pg}${seen[pg] ? `g${gs[0].i + 1}` : ''}`; seen[pg] = 1;   // SBLINE: a sheet per group of girders with the same results (was: per type, its design line's)
      if (A && B) addParts(id, `ANALYSIS DIAGRAMS ${ln.join(', ')} (${ext ? 'EXTERIOR' : 'INTERIOR'})`, ['ms', 'df'].map(part => ({ fn: diag, c: { A, name: ln.join(', '), part } })), 48);   // SBELB: paper B, two sheets
      else if (A) add(id, `ANALYSIS DIAGRAMS ${ln.join(', ')} (${ext ? 'EXTERIOR' : 'INTERIOR'})`, diag, { A, name: ln.join(', '), gs }, 48); else skip(`ANALYSIS DIAGRAMS ${ln.join(', ')}`, str(resOf(C, gs[0]).err.an || resOf(C, gs[0]).err.all || 'NO ANALYSIS').toUpperCase().slice(0, 80)); }); }
    /* SBELB: paper B, a sheet of text (summary, reactions) whose table does not fit at full size: the table over numbered sheets; the stud detail
       where the detail and its pitch table fit only above 1" = 2'-0": the detail alone, the table on the sheets after it */
    /* CAD-5 (2026-12-13): paper B, the diaphragm sheets (0.125 in text): with bay depth groups, each group's sheets in turn (cfg; they were
       stacked on one sheet); a pair of enlarged views (AB, CD) that does not fit one sheet, one view a sheet */
    const cfPartsB = () => { const ng = (cfGroups(P) || [null]).length, out = [];
      for (let gi = 0; gi < ng; gi++) { const gc = ng > 1 ? { cfg: gi } : {}; out.push({ fn: cf, c: { part: 'el', ...gc } });
        ['AB', 'CD'].forEach(o => { const c = { part: 'det', only: o, ...gc }; if (fitK(cf, c, 4)) out.push({ fn: cf, c }); else o.split('').forEach(x => out.push({ fn: cf, c: { ...c, only: x } })); }); }
      return out; };
    const addText = (id, title, fn, tab) => { if (!B || fitK(fn, {}, 1) === 1) add(id, title, fn, {}, 1); else addParts(id, title, tabFn([tab]), 1); };
    if (RS && RS.pgs.some(pg => (RS.pg[pg].gov || []).length)) addText('summ', 'DESIGN SUMMARY', summary, summTab(C)); else skip('DESIGN SUMMARY', RS ? 'NO CHECK RESULTS' : NOR);
    if (RS && RS.pgs.some(anOk)) addText('reac', 'BEARING REACTIONS', reac, reacTab(C)); else skip('BEARING REACTIONS', RS ? 'THE STRUCTURAL ANALYSIS HAS INPUT ERRORS' : NOR);
    if (RS && RS.pgs.some(pg => RS.pg[pg].fat && RS.pg[pg].fat.FR && (RS.pg[pg].fat.FR.rows || []).length)) { if (B && fitK(fat, {}, 1) !== 1) addParts('fat', 'FATIGUE AND FRACTURE', tabFn(fatTabs(C)), 1); else add('fat', 'FATIGUE AND FRACTURE', fat, {}, 1); } else skip('FATIGUE AND FRACTURE', RS ? 'NO FATIGUE DETAILS' : NOR);
    if (G.deck.ohL > 0) add('oh', 'DECK OVERHANG', FS(overhang), {}, 4); else skip('DECK OVERHANG', 'NO LEFT DECK OVERHANG');
    if (((G.stf || {}).bearing || {}).types) { const bT = G.stf.bearing.types, tys = (G.sup.length > 2 ? ['A', 'B'] : ['A']).filter(k => bT[k]);   // BSDET: paper B, two sheets per stiffener type
      if (B && tys.length) addParts('bs', 'BEARING STIFFENER DETAILS', tys.flatMap(ty => [{ fn: bs, c: { ty, only: 'main' } }, { fn: bs, c: { ty, only: 'end' } }]), 4); else add('bs', 'BEARING STIFFENER DETAILS', bs, {}, 4); } else skip('BEARING STIFFENER DETAILS', 'NO BEARING STIFFENER TYPES');
    if (jackOn(C)) { const t = 'JACKING FOR BEARING REPLACEMENT'; if (B && !((fitK(jack, {}, 4) || Infinity) <= 16)) addParts('jack', t, [...jackTys(C).map(ty => ({ fn: FS(jack), c: { ty, part: 'v' } })), ...tabFn([jackNotes(C), ...(jackTab(C).rows.length ? [jackTab(C)] : [])])], 4); else add('jack', t, FS(jack), {}, 4); }   // SBJACK
    // DIADET: paper B, the diaphragm elevations, then the enlarged connection views two to a sheet (at half their paper D scales)
    if (window.SBDCrossframes && G.nb > 1) { if (B && G.cf.dia) addParts('cf', 'DIAPHRAGM DETAILS', cfPartsB(), 4); else add('cf', G.cf.dia ? 'DIAPHRAGM DETAILS' : 'CROSS-FRAME DETAILS', cf, {}, 4); } else skip('CROSS-FRAME DETAILS', 'ONE GIRDER');
    if (G.girders.some(g => g.cps.length || g.stiff.length)) add('ts', 'STIFFENER AND CONNECTION PLATE DETAILS', ts, {}, 4); else skip('STIFFENER AND CONNECTION PLATE DETAILS', 'NO CONNECTION PLATES OR STIFFENERS');
    if (studZones(C) && B && !((fitK(sc, {}, 3) || Infinity) <= 24)) addParts('sc', 'SHEAR CONNECTOR DETAILS', [{ fn: FS(sc), c: { noTable: true } }, ...tabFn([scTab(C)])], 3);
    else if (studZones(C)) add('sc', 'SHEAR CONNECTOR DETAILS', FS(sc), {}, 3); else skip('SHEAR CONNECTOR DETAILS', RS ? 'NO STUD PITCH ZONES' : `NO STUD PITCH ZONES ENTERED; ${NOR}`);
    if (B && !fitK(std, {}, 3)) addParts('std', 'STANDARD DETAILS AND STAGING NOTES', ['a', 'b'].map(part => ({ fn: std, c: { part } })), 3);   // SBELB: paper B, two sheets where one does not fit
    else add('std', 'STANDARD DETAILS AND STAGING NOTES', std, {}, 3);
    if (!RS) skip('FLANGE TRANSITION DETAILS', NOR); else if (trGroups(C).length) add('wt', 'FLANGE TRANSITION DETAILS', wt, {}, 3); else skip('FLANGE TRANSITION DETAILS', 'NO SHOP FLANGE TRANSITIONS');
    if (opt.set) { C.miss.splice(0, C.miss.length, ...C.miss.filter(q => (/^(ANALYSIS DIAGRAMS|DESIGN SUMMARY|FATIGUE|GIRDER SECTION)/.test(q[0]) ? 'D' : 'P') === opt.set));
      const mine = B ? list.filter(q => q.id === 'cover' || setOf(q.id) === opt.set) : fillSheets(list, C, opt.set); list.splice(0, list.length, ...mine); }   // SBSET
    const only = opt.only ? list.filter(s => opt.only.includes(s.grp || s.id) || (s.ids || []).some(i => opt.only.includes(i))) : list;
    only.forEach(s => C.list.push(s.title));
    /* CAD-5: paper B, the cover on two sheets where one does not fit (C.m: the index rows on the first, the most that fit) */
    if (B && only[0] && only[0].id === 'cover' && !coverFits({ ...C })) { const c0 = only[0]; only.splice(1, 0, { ...c0, id: 'cover2' }); C.list.splice(1, 0, ''); C.list[0] = 'COVER AND SHEET INDEX (1 OF 2)'; C.list[1] = 'COVER AND SHEET INDEX (2 OF 2)';
      let m = C.list.length; while (m > 2 && !coverFits({ ...C, part: 1, m })) m--;
      only[0] = { ...c0, title: C.list[0], c: { ...c0.c, part: 1, m } }; only[1] = { ...c0, id: 'cover2', grp: 'cover', title: C.list[1], c: { ...c0.c, part: 2, m } }; c0.grp = 'cover'; only[0].grp = 'cover'; }
    let ox = 0; const sheets = [];
    only.forEach((S, i) => { const kAt = S.kOf ? (sheets.find(q => q.id === S.kOf) || {}).k : null; const r = sheet(D, { ...S, kAt, paper: opt.paper || 'D', n: i + 1, of: only.length, half: !!opt.half }, ox, C); sheets.push(r); ox += r.W + 2 * r.k * 12; });
    secNumbers(D, sheets);
    return { D, sheets, miss: C.miss, Q: quantities(G, RS) };
  }

  window.SBDSheets = { PAPER, AREA, pen, penLw, TBW, TBH2, GAM, results, resultsAsync, env, tenths, at, quantities, weld, build, sheet, fwSize, gsecData, gsecGraphic, gsecBlocks, BARN };
})();
