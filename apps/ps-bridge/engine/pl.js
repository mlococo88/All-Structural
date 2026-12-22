/* apps/ps-bridge/engine/pl.js — PL-A: the pedestrian live load in the girder design (window.PSBPL). Classic script, no DOM.
   Created 2026-11-23 (engineer, 2026-11-23: "close the gaps vs the Steel Bridge app": pedestrian live load and utilities in the analysis;
   fixlog/ps-bridge.md PL-A). Mirrors the Steel Bridge app (apps/steel-bridge/engine/loads.js dead(): the load and its distribution;
   engine/analysis.js analyzeGirder / llPL: w_PL on the + and − parts of each influence line, no distribution factor, no IM, added once to
   LL+IM in every module; not in fatigue or the live-load deflection).

   Code (cited, not copied): AASHTO LRFD 10th Ed. (2024)
     Art. 3.6.1.6    a pedestrian load of 0.075 ksf on sidewalks wider than 2.0 ft, considered together with the vehicular design live
                     load in the vehicle lane (the load and its girder shares: engine/bridge-dl.js);
     Art. 3.6.2.1    the dynamic load allowance applies to the vehicles: none on the pedestrian load;
     Table 3.4.1-1   PL takes the live-load factor: Strength I 1.75, Service I 1.00, Service III γ_LL (opt.gLLs3, 0.8 by default);
     Art. 3.6.1.4.1  fatigue: the fatigue truck only (no PL); Art. 2.5.2.6.2 the live-load deflection: the vehicular load (no PL).

   AN ENGINE ADDITION MADE APP-SIDE (CLAUDE.md §4). The moved engine (engine/pbd-*.js, verbatim, frozen) is NOT edited and has no input for
   a pedestrian load: its live load reaches every check through six functions of computeAll (pbd-compute.js "live load (per girder)":
   MLLx, VLLx, MLLpos, MLLneg, VLLpos, VLLneg) and one expression at the pier (mll). Those are local to computeAll, so they cannot be
   wrapped from outside as distFactors is (engine/rigid.js, engine/lldf-fg.js). For a girder WITH a pedestrian load (inputs.pl.w > 0)
   this file therefore runs a copy of computeAll made at run time from the engine's own text (Function.prototype.toString) with the
   EDITS below: each renames one of the six functions to <name>_0 and the copy defines <name> = <name>_0 + the pedestrian part
   (channels()), and the pier's M_LL takes the pedestrian part (pierNeg()). Every edit's anchor must be found exactly once, else an error is
   thrown (no silent fallback). A girder WITHOUT a pedestrian load (every project saved before; no inputs.pl) runs the engine's own
   computeAll, untouched: nothing here is used. tests/engine/psbridge-pl.test.mjs: the copy with w_PL = 0 gives the engine's result on
   every parity case at tolerance 0; hand checks of the pedestrian part.

   The pedestrian part (w = w_PL of the girder line, klf; no DF, no IM), per girder:
     simple span (the engine's own HL-93, or an entered M_LL / V_LL):
       M_PL(x)  = w x (L − x) / 2                       the span loaded (the + area of the moment influence line), kip-ft
       V_PL+(x) = w (L − x)² / (2 L),  V_PL−(x) = −w x² / (2 L)     the + and − areas of the shear influence line, kip
       the shear envelope takes w (L − x_m)² / (2 L), x_m = min(x, L − x)
     spans made continuous (the engine's FE unit, PBD.contFE / sgBeam): the + and − areas of each node's influence line, which the
       engine already has for its 0.64 klf lane load (lanePos, laneNeg of each node's HL-93 row): A± = lane± / 0.64 (ft² for moments, ft
       for shears); M_PL±(x) = w A_M±, V_PL±(x) = w A_V±, linear between the nodes as PBD.contFE.at; at the pier M_PL,n = −w A_M−
     imported demands (a MIDAS file or a custom table): NOT added (the file is the composite-stage analysis and is used as given: it is
       assumed to include the pedestrian load, engineer's decision 2026-11-23; the note of engine/demands.js assumed() says so on the
       input side, the output tabs and in the Report).
   The owner's design load multiplier m (RIDOT BDM 3.4.1.2, 1.2) multiplies HL-93 (LL+IM) only, not PL (PLM, engineer 2026-12-01, as the
   Steel Bridge app: m (LL+IM) + PL; before: m multiplied PL too). MEDITS below. The engine's R.MLL / R.VLL (midspan / support HL-93 values) stay HL-93
   only: the live-load deflection and the Loads tab's HL-93 values are unchanged.

   run(inp, inner) -> R with R.pl = { w, mode: 'simple' | 'cont' | 'ext', L, x: L/2, Mmid, Mhl (HL-93 + IM per girder at L/2, kip-ft),
     Vsup, Vhl (at the support), [AMp, AVp (cont: the areas)], [pier: { side, A, M }] } when inputs.pl.w > 0; else inner(inp) unchanged.
   steps(add, inp, R): the worked steps (ids ld.pl.*, Loads & LLDF tab and Report). */
(function () {
  'use strict';
  const W = typeof window !== 'undefined' ? window : globalThis;
  const LANE = 0.64;   // klf, the design lane load of the engine's HL-93 rows (3.6.1.2.4): lane± / 0.64 = the influence-line areas
  const A10 = 'AASHTO LRFD 10th Ed. ';
  /* the edits of the copy: [anchor (exactly once in computeAll's text), replacement] */
  const TAIL = "  const VLLneg = useExt? ext.V_LLneg : useFE? (x)=>dfv*fe.at(x,'Vn') : (x)=>-VLL*(1-x/L);";
  const EDITS = [
    ['  const MLLx = useExt? ext.M_LL : useFE? feM', '  const MLLx_0 = useExt? ext.M_LL : useFE? feM'],
    ['  const VLLx = useExt? ext.V_LL : useFE?', '  const VLLx_0 = useExt? ext.V_LL : useFE?'],
    ['  const MLLpos = useExt? ext.M_LLpos :', '  const MLLpos_0 = useExt? ext.M_LLpos :'],
    ['  const MLLneg = useExt? ext.M_LLneg :', '  const MLLneg_0 = useExt? ext.M_LLneg :'],
    ['  const VLLpos = useExt? ext.V_LLpos :', '  const VLLpos_0 = useExt? ext.V_LLpos :'],
    [TAIL, TAIL.replace('const VLLneg =', 'const VLLneg_0 =')
      + '\n  const PL_=window.PSBPL.channels({inp,L,useExt,useFE,fe,g,cp,df,dfm,dfv,mLL},{MLLx:MLLx_0,VLLx:VLLx_0,MLLpos:MLLpos_0,MLLneg:MLLneg_0,VLLpos:VLLpos_0,VLLneg:VLLneg_0});'
      + '\n  const MLLx=PL_.MLLx, VLLx=PL_.VLLx, MLLpos=PL_.MLLpos, MLLneg=PL_.MLLneg, VLLpos=PL_.VLLpos, VLLneg=PL_.VLLneg;'],
    ['mll=-dfm*q.nd.Mn, mrn=restr?', 'mll=PL_.pierMll(q,-dfm*q.nd.Mn), mrn=restr?']   // RSW: pierMll(q, b) = b + pierNeg(q) (the same arithmetic), or the two cases' pick
  ];
  /* PLM (2026-12-01, engineer: RIDOT BDM 3.4.1.2's design load multiplier 1.2 applies to HL-93 only, as the Steel Bridge app: m (LL+IM) + PL):
     every place the engine multiplies its live load by the owner multiplier mLL (Strength I, Service I / III: the stress grid, the deck,
     V_u, the continuous unit's combinations, the pier, the positive moment connection and the fatigue permanent part that cancels the grid's
     Service III term) takes mLL X − (mLL − 1) X_PL = mLL X_LL+IM + X_PL, X_PL the pedestrian part of X at the same station (PL_.p, pierPL).
     The engine's own quantities (M_LL, V_LL in the grid, diagrams and rating) keep LL+IM+PL; the load rating, the deflection and fatigue
     have no multiplier (as before). mLL = 1 (every owner but RIDOT): mLL X − 0 = X, the same result bit for bit.
     [anchor, replacement, the number of times the anchor is in the text]: substrings that the UT edits (engine/ut.js) keep inside its wrappers */
  const MEDITS = [
    ['mLL*Mll', 'mLL*Mll-(mLL-1)*PL_.p.Mpos(x)', 4], ['mLL*Mn)', 'mLL*Mn-(mLL-1)*PL_.p.Mneg(x))', 3],
    ['mLL*VLLx(x)', 'mLL*VLLx(x)-(mLL-1)*PL_.p.Vx(x)', 2],
    ['mLL*mllp', 'mLL*mllp-(mLL-1)*PL_.p.Mpos(x)/12', 3], ['mLL*mlln', 'mLL*mlln-(mLL-1)*PL_.p.Mneg(x)/12', 3],
    ['mLL*vllp', 'mLL*vllp-(mLL-1)*PL_.p.Vpos(x)', 2], ['mLL*vlln', 'mLL*vlln-(mLL-1)*PL_.p.Vneg(x)', 2],
    ['(mLL*r.Mll)', '(mLL*r.Mll-(mLL-1)*PL_.p.Mpos(r.x))', 1],
    ['1.75*(mLL*mll)+mrn)', '1.75*(mLL*mll-(mLL-1)*PL_.pierPL(q))+mrn)', 1],
    ['1.75*(mLL*MLLn)+MrnPier', '1.75*(mLL*MLLn-(mLL-1)*(pier?PL_.pierPL(pier):0))+MrnPier', 1],
    ['+mLL*mll}', '+mLL*mll-(mLL-1)*(mll>0?PL_.p.Mpos(x)/12:0)}', 1]
  ];
  const COPIES = new Map(); let LAST = null, LASTSW = null;
  /* engine(f): the copy of f (the engine's computeAll, or engine/ut.js's copy of it when the girder also has utilities: PLM, the UT copy is
     made first so that its whole-line anchors are found) with the edits; made once per source function (the engine's own text, so the
     same arithmetic everywhere else) */
  function engine(f) {
    f = f || W.computeAll;
    if (COPIES.has(f)) return COPIES.get(f);
    let src = f.toString();
    EDITS.forEach(([a, b]) => { const k = src.split(a).length - 1; if (k !== 1) throw new Error(`PSBPL: the engine text has ${k} matches of an edit anchor (expected 1): ${a.slice(0, 60)}`); src = src.replace(a, () => b); });
    MEDITS.forEach(([a, b, k0]) => { const k = src.split(a).length - 1; if (k !== k0) throw new Error(`PSBPL: the engine text has ${k} matches of an edit anchor (expected ${k0}): ${a.slice(0, 60)}`); src = src.split(a).join(b); });
    const c = (0, eval)('(' + src.replace(/^function\s+\w+\s*\(/, 'function computeAllPL(') + ')');
    COPIES.set(f, c); return c;
  }
  const wOf = inp => { const w = inp && inp.pl ? +inp.pl.w : 0; return w > 0 && isFinite(w) ? w : 0; };
  /* areas(fe): per node of the span, the + and − influence-line areas of the moment and of the shear (the engine's lane rows / 0.64) */
  function areas(fe) {
    const beam = W.PBD.sgBeam(fe.spans, false), i0 = beam.sup[fe.s - 1], i1 = beam.sup[fe.s];
    return fe.nodes.map((nd, k) => { const i = i0 + k, v = i < i1 ? beam.VLLr[i] : beam.VLL[i - 1];   // the shear row PBD.contFE takes for the node
      return { x: nd.x, Mp: nd.ll.lanePos / LANE, Mn: nd.ll.laneNeg / LANE, Vp: v.lanePos / LANE, Vn: v.laneNeg / LANE }; });
  }
  /* at(nodes, x, key): linear between the nodes, as PBD.contFE's at() */
  function at(nodes, x, key) {
    if (x <= nodes[0].x) return nodes[0][key];
    for (let j = 1; j < nodes.length; j++) if (x <= nodes[j].x + 1e-12) { const p = nodes[j - 1], q = nodes[j], t = (x - p.x) / Math.max(q.x - p.x, 1e-12); return p[key] + (q[key] - p[key]) * t; }
    return nodes[nodes.length - 1][key];
  }
  /* SHLL-B (2026-12-22, engineer 2026-12-18; CLAUDE.md §4): the shear skew correction tapered along the span (inputs.vTaper, from
     P.xs.lldf.skewVx 'taper'; AASHTO LRFD 10th Ed. Art. 4.6.2.2.3c), as the Steel Bridge app: the live-load shears of the engine (V_LL+IM = DF_V V)
     are multiplied by SharedLLDF.skewTaper(c_V, x): 1 at each support, falling linearly to 1 / c_V at mid-span. cVof(df): the correction contained
     in the factor used (engine/lldf-opt.js: 1 on an interior girder with "exterior girders only"; the interior girder's where DF_V was raised to
     it). Not for entered factors, an entered V_LL or imported live load (c_V not known); the pedestrian load has no factor. The support values
     (R.VLL, R.dfv, the reactions) keep the full correction. No inputs.vTaper: nothing here runs. */
  const cVof = df => { const q = df && df.opt, v = q ? (q.policyV && q.int ? q.int.skV : q.cV) : df && df.skV; return v > 1 ? +v : 1; };
  const taperOn = c => !!(c.inp && c.inp.vTaper && c.inp.loads && c.inp.loads.dfAuto && !c.useExt && (c.useFE || c.inp.loads.llAuto));
  let LASTTP = null;
  function channels(c, ch0) {
    if (!taperOn(c)) { LASTTP = null; return channels0(c, ch0, null); }
    const cV = cVof(c.df), L = c.L, T = W.SharedLLDF.skewTaper, t = x => T(cV, x, 0, L), tp = { cV, L };
    Object.defineProperty(tp, 'at', { value: t, enumerable: false });
    const o = channels0(c, Object.assign({}, ch0, { VLLx: x => ch0.VLLx(x) * t(x), VLLpos: x => ch0.VLLpos(x) * t(x), VLLneg: x => ch0.VLLneg(x) * t(x) }), tp);
    LASTTP = tp; return o;
  }
  /* channels(c, ch): the six live-load functions of the copy (kip-in, kip), = the engine's (ch) + the pedestrian part; w = 0: ch itself */
  function channels0(c, ch, tp) {   // tp: SHLL-B, the taper of case 1 (ch already has it), or null
    const Z = () => 0, P0 = { Mpos: Z, Mneg: Z, Vpos: Z, Vneg: Z, Vx: Z };   // PLM: the pedestrian parts (none)
    const w = wOf(c.inp), L = c.L, none = { MLLx: ch.MLLx, VLLx: ch.VLLx, MLLpos: ch.MLLpos, MLLneg: ch.MLLneg, VLLpos: ch.VLLpos, VLLneg: ch.VLLneg, pierNeg: () => 0, pierMll: (q, b) => b, p: P0, pierPL: Z };
    LASTSW = null;
    if (c.inp && c.inp.swEnv && !c.useExt && W.PSBRidotSW) return envChannels(c, ch, w, tp);   // RSW: the two live-load cases of RIDOT BDM 3.4.1.1.1
    if (!(w > 0)) { LAST = null; return none; }
    if (c.useExt) { LAST = { w, mode: 'ext', L }; return none; }
    const out = { w, mode: c.useFE ? 'cont' : 'simple', L, x: L / 2 };
    let o;
    if (c.useFE) {
      const N = areas(c.fe), A = (x, k) => at(N, x, k);
      const MLLpos = x => ch.MLLpos(x) + w * A(x, 'Mp') * 12, MLLneg = x => ch.MLLneg(x) + w * A(x, 'Mn') * 12;
      const VLLpos = x => ch.VLLpos(x) + w * A(x, 'Vp'), VLLneg = x => ch.VLLneg(x) + w * A(x, 'Vn');
      o = { MLLpos, MLLneg, VLLpos, VLLneg,
        MLLx: x => { const p = MLLpos(x), n = MLLneg(x); return Math.abs(p) >= Math.abs(n) ? p : n; },   // the engine's feM rule on LL+IM + PL
        VLLx: x => Math.max(Math.abs(VLLpos(x)), Math.abs(VLLneg(x))),
        pierNeg: q => { const a = q.nd.ll.laneNeg / LANE, M = -w * a; (out.pier = out.pier || []).push({ side: q.side, A: a, M }); return M; },
        pierPL: q => { const r = (out.pier || []).find(z => z.side === q.side); return r ? r.M : 0; } };
      // PLM: the pedestrian part of each channel at x (kip-in, kip); the envelopes take the branch the full value takes
      o.p = { Mpos: x => w * A(x, 'Mp') * 12, Mneg: x => w * A(x, 'Mn') * 12, Vpos: x => w * A(x, 'Vp'), Vneg: x => w * A(x, 'Vn'),
        Vx: x => (Math.abs(VLLpos(x)) >= Math.abs(VLLneg(x)) ? w * A(x, 'Vp') : -w * A(x, 'Vn')) };
      out.AMp = A(L / 2, 'Mp'); out.AMn = A(L / 2, 'Mn'); out.AVp = N[0].Vp; out.AVn = N[0].Vn;
      out.Mmid = w * out.AMp; out.Vsup = w * Math.max(Math.abs(out.AVp), Math.abs(out.AVn));
    } else {
      const Mp = x => w * x * (L - x) / 2, Vp = x => w * (L - x) * (L - x) / (2 * L), Vn = x => -w * x * x / (2 * L);
      o = { MLLx: x => ch.MLLx(x) + Mp(x) * 12, MLLpos: x => ch.MLLpos(x) + Mp(x) * 12, MLLneg: ch.MLLneg,
        VLLx: x => { const xm = Math.min(x, L - x); return ch.VLLx(x) + Vp(xm); }, VLLpos: x => ch.VLLpos(x) + Vp(x), VLLneg: x => ch.VLLneg(x) + Vn(x), pierNeg: () => 0,
        pierPL: Z, p: { Mpos: x => Mp(x) * 12, Mneg: Z, Vpos: Vp, Vneg: Vn, Vx: x => Vp(Math.min(x, L - x)) } };   // PLM: the pedestrian parts
      out.Mmid = Mp(L / 2); out.Vsup = Vp(0);
    }
    out.Mhl = ch.MLLpos(L / 2) / 12; out.Vhl = ch.VLLx(0);   // the engine's HL-93 + IM per girder at the same sections (display)
    Object.defineProperty(out, 'part', { value: o.p, enumerable: false }); Object.defineProperty(out, 'pierPL', { value: o.pierPL, enumerable: false });   // PLM: the pedestrian parts at any x, for the worked steps (not enumerable: R's JSON as before)
    o.pierMll = (q, b) => b + o.pierNeg(q);   // RSW: the pier's M_LL as before (-dfm M_n + M_PL,n)
    LAST = out; return o;
  }
  /* envChannels(c, ch, w) (RSW, 2026-12-01; engine/ridotsw.js): the two live-load cases of RIDOT BDM 3.4.1.1.1. Case 1 = the engine's channel
     ch (case 1's DF, no pedestrian load); case 2 = r ch + X_PL (r = DF_2 / DF_1: r_M on moments, r_V on shears; X_PL the pedestrian part as
     above, 0 when w_PL = 0). Per channel and x: the case with the larger factored m X_LL+IM + X_PL (negative channels: the more negative; a
     tie keeps case 1, whose value is the engine's own, bit for bit). p (PLM): the pedestrian part of the value taken (0 in case 1).
     LASTSW (R.swCases): case 2's factors (PSBRidotSW.cases), m, the pier picks; at(kind, x) (not enumerable) both cases at x. */
  function envChannels(c, ch, w, tp) {
    const Z = () => 0, L = c.L, mL = c.mLL > 0 ? c.mLL : 1, K = W.PSBRidotSW.cases(c, c.inp.swEnv), rM = K.rM, rV = K.rV;
    // SHLL-B: case 2 tapers with its own c_V: its ratio to case 1 at x is r_V t_2(x) / t_1(x) (1 at the supports)
    const cV2 = tp ? (tp.cV2 = cVof(K.df2)) : 1, rVx = tp && cV2 !== tp.cV ? x => rV * W.SharedLLDF.skewTaper(cV2, x, 0, L) / tp.at(x) : () => rV; delete K.df2;
    let pp, N = null, out = null;
    if (w > 0) {
      out = { w, mode: c.useFE ? 'cont' : 'simple', L, x: L / 2, case2: true };
      if (c.useFE) { N = areas(c.fe); const A = (x, k) => at(N, x, k); pp = { Mpos: x => w * A(x, 'Mp') * 12, Mneg: x => w * A(x, 'Mn') * 12, Vpos: x => w * A(x, 'Vp'), Vneg: x => w * A(x, 'Vn') }; }
      else pp = { Mpos: x => w * x * (L - x) / 2 * 12, Mneg: Z, Vpos: x => w * (L - x) * (L - x) / (2 * L), Vneg: x => -w * x * x / (2 * L) };
    } else pp = { Mpos: Z, Mneg: Z, Vpos: Z, Vneg: Z };
    // LLSH-PIER2 (engineer 2026-12-17: "match the Steel app"): in the pier regions of LLSH-PIER (engine/lldf-pier.js: fe.pierDF, the nodes'
    // pierSide), case 2 takes its own moment factor at L_pier = ½(L_1 + L_2), DF_M,pier,2 (PSBRidotSW.cases with that L), so the ratio there is
    // r_M,pier = DF_M,pier,2 / DF_M,pier,1 in place of r_M = DF_M,2 / DF_M,1 (WAS: r_M everywhere). rNeg(x): the ratio of case 2's negative
    // moment to case 1's at x, from the nodes (linear between them as the engine's fe.at); no pier region: r_M.
    const PD = c.useFE && c.fe && c.fe.pierDF, rPier = {}, pierR2 = [];
    if (PD) PD.sides.forEach(q => { try { const K2 = W.PSBRidotSW.cases(Object.assign({}, c, { inp: Object.assign({}, c.inp, { L: q.Lavg }) }), c.inp.swEnv);
      if (isFinite(K2.dfm2) && q.dfmP > 0) { rPier[q.side] = K2.dfm2 / q.dfmP; pierR2.push({ side: q.side, Lavg: q.Lavg, dfmP1: q.dfmP, dfmP2: K2.dfm2, r: rPier[q.side] }); } } catch (e) { /* r_M */ } });
    const rNode = nd => (nd.pierSide && rPier[nd.pierSide] != null ? rPier[nd.pierSide] : rM);
    const N2 = pierR2.length ? c.fe.nodes.map(nd => ({ x: nd.x, a: nd.Mn, b: nd.Mn * rNode(nd) })) : null;
    const rNeg = x => { if (!N2) return rM; const a = at(N2, x, 'a'); return Math.abs(a) > 1e-12 ? at(N2, x, 'b') / a : rM; };
    const pk = (c1, r, p, sg) => { const f1 = mL * c1, f2 = mL * r * c1 + p; return sg * (f2 - f1) > 1e-12 ? { case: 2, v: r * c1 + p, p, c1, r, f1, f2, pl: p } : { case: 1, v: c1, p: 0, c1, r, f1, f2, pl: p }; };
    const P = {
      MLLpos: x => pk(ch.MLLpos(x), rM, pp.Mpos(x), 1), MLLneg: x => pk(ch.MLLneg(x), rNeg(x), pp.Mneg(x), -1),
      VLLpos: x => pk(ch.VLLpos(x), rVx(x), pp.Vpos(x), 1), VLLneg: x => pk(ch.VLLneg(x), rVx(x), pp.Vneg(x), -1) };
    const neg = q => ({ case: q.case, v: -q.v, p: -q.p, c1: -q.c1, r: q.r, f1: -q.f1, f2: -q.f2, pl: -q.pl });
    if (c.useFE) {
      P.MLLx = x => { const a = P.MLLpos(x), b = P.MLLneg(x); return Math.abs(a.v) >= Math.abs(b.v) ? a : b; };   // the engine's feM rule on the values taken
      P.VLLx = x => { const a = P.VLLpos(x), b = P.VLLneg(x); return Math.abs(a.v) >= Math.abs(b.v) ? a : neg(b); };
    } else {
      P.MLLx = x => pk(ch.MLLx(x), rM, pp.Mpos(x), 1);
      P.VLLx = x => pk(ch.VLLx(x), rVx(x), pp.Vpos(Math.min(x, L - x)), 1);
    }
    const SW = Object.assign(K, { mL, w, pier: [], ...(pierR2.length ? { pierR2 } : {}) });
    // the pier's mll is a magnitude (−DF_M M_n with M_n < 0, + M_PL,n = −w A⁻ > 0): the larger factored value governs
    const pierPick = (q, b) => { const pl = w > 0 && c.useFE ? -w * q.nd.ll.laneNeg / LANE : 0, r = rNode(q.nd), z = pk(b, r, pl, 1);
      SW.pier.push({ side: q.side, case: z.case, c1: b, pl, p: z.p, v: z.v, f1: z.f1, f2: z.f2, r, ...(r !== rM ? { rPier: true } : {}) }); return z; };
    const o = { MLLx: x => P.MLLx(x).v, VLLx: x => P.VLLx(x).v, MLLpos: x => P.MLLpos(x).v, MLLneg: x => P.MLLneg(x).v, VLLpos: x => P.VLLpos(x).v, VLLneg: x => P.VLLneg(x).v,
      pierNeg: () => 0, pierMll: (q, b) => pierPick(q, b).v,
      pierPL: q => { const r = SW.pier.find(z => z.side === q.side); return r ? r.p : 0; },
      p: { Mpos: x => P.MLLx(x).p, Mneg: x => P.MLLneg(x).p, Vpos: x => P.VLLpos(x).p, Vneg: x => P.VLLneg(x).p, Vx: x => P.VLLx(x).p } };
    if (c.useFE) o.p.Mpos = x => P.MLLpos(x).p;
    const AT = { Mpos: c.useFE ? 'MLLpos' : 'MLLx', Mneg: 'MLLneg', Vpos: 'VLLpos', Vneg: 'VLLneg', Vx: 'VLLx' };
    Object.defineProperty(SW, 'at', { value: (kind, x) => (AT[kind] ? P[AT[kind]](x) : null), enumerable: false });
    if (out) {   // the pedestrian load's display (R.pl, the steps ld.pl.*): case 2's HL-93 and PL (the PL parts as when the pedestrian load always acts)
      if (c.useFE) { out.AMp = at(N, L / 2, 'Mp'); out.AMn = at(N, L / 2, 'Mn'); out.AVp = N[0].Vp; out.AVn = N[0].Vn; out.Mmid = w * out.AMp; out.Vsup = w * Math.max(Math.abs(out.AVp), Math.abs(out.AVn));
        out.pier = []; const pn = o.pierMll; o.pierMll = (q, b) => { const a = q.nd.ll.laneNeg / LANE; out.pier.push({ side: q.side, A: a, M: -w * a }); return pn(q, b); }; }
      else { out.Mmid = w * (L / 2) * (L - L / 2) / 2; out.Vsup = w * L * L / (2 * L); }
      out.Mhl = rM * ch.MLLpos(L / 2) / 12; out.Vhl = rV * ch.VLLx(0);
      Object.defineProperty(out, 'part', { value: o.p, enumerable: false }); Object.defineProperty(out, 'pierPL', { value: o.pierPL, enumerable: false });
    }
    LAST = out; LASTSW = SW; return o;
  }
  // IMP-N (2026-11-23, engineer's decision): imported demands are used as given and are ASSUMED to include the pedestrian load (wording only)
  const WARN_EXT = 'Pedestrian live load: this girder type takes its composite-stage demands from an imported file or table, which are used as given. The imported live load must already include the pedestrian load of the Cross-section tab: it is NOT added by this app (AASHTO LRFD 10th Ed. 3.6.1.6).';
  /* run(inp, inner): inner(inp) (the app's engine call) with the global computeAll replaced by the copy for that call when the girder has a
     pedestrian load (restored after); R.pl = the pedestrian part. No pedestrian load: inner(inp), nothing else. */
  function run(inp, inner) {
    if (!(wOf(inp) > 0) && !(inp && (inp.swEnv || inp.vTaper))) return inner(inp);   // RSW: the two-case run (inputs.swEnv) also with w_PL = 0
    const orig = W.computeAll, f = engine(orig); let R;
    LAST = null; LASTSW = null; LASTTP = null; W.computeAll = f;
    try { R = inner(inp); } finally { W.computeAll = orig; }
    if (R && !R.error && LAST) { R.pl = LAST; if (LAST.mode === 'ext' && Array.isArray(R.warns)) R.warns.push(WARN_EXT); }
    if (R && !R.error && LASTTP) R.vTaper = LASTTP;   // SHLL-B
    else if (R && !R.error && inp.vTaper && !R.useExt && Array.isArray(R.warns)) R.warns.push('Shear skew correction along the girder: "tapered" is chosen, but the shear distribution factor or the live-load shear of this girder is entered, so its skew correction is not known: it is used over the whole span (not tapered).');
    if (R && !R.error && LASTSW) R.swCases = LASTSW;   // RSW (engine/ridotsw.js)
    LAST = null; LASTSW = null; return R;
  }
  /* steps(add, inp, R, h): the worked steps of the pedestrian part (kit 'ld': ids ld.pl.*); h = { n, g, par } of engine/worked.js */
  function steps(add, inp, R, h) {
    const q = R && R.pl; if (!q) return;
    const n = h.n, L = q.L, w = q.w, ref = A10 + 'Art. 3.6.1.6';
    add({ id: 'pl.w', label: 'Pedestrian live load on this girder line', sym: 'w_{PL}', value: w, unit: 'klf', d: 4, ref,
      note: 'The girder line\'s share of the sidewalk load: 75 psf (or the value entered) on the walkable width of each sidewalk wider than 2.0 ft, distributed to the girder lines by the project\'s dead-load distribution method, as the Steel Bridge app (the distribution steps above: w_PL of the line). No distribution factor and no dynamic load allowance (3.6.2.1).' }, undefined, 'pl.w');
    if (q.mode === 'ext') { add({ id: 'pl.ext', label: 'Pedestrian live load not added: imported demands', sym: 'M_{PL}', value: 0, unit: 'kip-ft', d: 1, ref, note: WARN_EXT }); return; }
    if (q.mode === 'simple') {
      add({ id: 'pl.M', label: 'Pedestrian load moment at midspan (the span loaded)', sym: 'M_{PL}', eq: '\\frac{w_{PL}L^{2}}{8}', sub: `\\frac{${n(w, 4)}(${n(L, 2)})^{2}}{8}`, value: q.Mmid, unit: 'kip-ft', d: 1, ref,
        note: 'At a section x: M_PL(x) = w_PL x (L − x) / 2.' }, w * L * L / 8, 'pl.Mmid');
      add({ id: 'pl.V', label: 'Pedestrian load shear at the support', sym: 'V_{PL}', eq: '\\frac{w_{PL}L}{2}', sub: `\\frac{${n(w, 4)}(${n(L, 2)})}{2}`, value: q.Vsup, unit: 'kip', d: 2, ref,
        note: 'At a section x_m from the nearer support: V_PL = w_PL (L − x_m)² / (2 L) (the load on the + part of the shear influence line).' }, w * L / 2, 'pl.Vsup');
    } else {
      add({ id: 'pl.M', label: 'Pedestrian load moment at midspan (the + area of the moment influence line of the continuous unit)', sym: 'M_{PL}', eq: 'w_{PL}\\,A^{+}_{M}', sub: `${n(w, 4)}(${n(q.AMp, 1)})`, value: q.Mmid, unit: 'kip-ft', d: 1, ref,
        note: 'A⁺ (ft²): the positive area of the influence line, the area the engine loads with its 0.64 klf lane load (lane moment / 0.64); the − area gives the negative moment. As the Steel Bridge app.' }, w * q.AMp, 'pl.Mmid');
      add({ id: 'pl.V', label: 'Pedestrian load shear at the left support (the larger of the + and − areas of the shear influence line)', sym: 'V_{PL}', eq: 'w_{PL}\\max(|A^{+}_{V}|, |A^{-}_{V}|)', sub: `${n(w, 4)}\\max(${n(Math.abs(q.AVp), 2)}, ${n(Math.abs(q.AVn), 2)})`, value: q.Vsup, unit: 'kip', d: 2, ref }, w * Math.max(Math.abs(q.AVp), Math.abs(q.AVn)), 'pl.Vsup');
      (q.pier || []).forEach((p, i) => add({ id: 'pl.Mn' + i, label: `Pedestrian load negative moment at the ${p.side} pier (the − area of its influence line)`, sym: 'M_{PL,n}', eq: '-w_{PL}\\,A^{-}_{M}', sub: `-${n(w, 4)}(${h.par(p.A, 1)})`, value: p.M, unit: 'kip-ft', d: 1, ref,
        note: 'Added to the HL-93 negative moment at the pier (Flexure tab, pier section).' }, -w * p.A, `pl.pier.${i}.M`));
    }
    const c2 = q.case2 ? 'Case 2 of RIDOT BDM 3.4.1.1.1 (curb-to-curb lanes, DF_2 = r DF_1; the case taken at each station: §ld.sw.cmp): ' : '';   // RSW
    add({ id: 'pl.MLLPL', label: c2 + 'Live load moment at midspan the checks take: HL-93 with IM and DF, plus the pedestrian load', sym: 'M_{LL+IM+PL}', eq: 'M_{LL+IM} + M_{PL}', sub: `${n(q.Mhl, 1)} + ${n(q.Mmid, 1)}`, value: q.Mhl + q.Mmid, unit: 'kip-ft', d: 1, ref: A10 + 'Art. 3.6.1.6, Table 3.4.1-1',
      note: 'The pedestrian load acts with the vehicular live load and takes its load factor: Strength I 1.75, Service I 1.00, Service III γ_LL; the owner\'s HL-93 multiplier m (RIDOT BDM 3.4.1.2, 1.2) multiplies the HL-93 part only, not the pedestrian load (PLM, 2026-12-01: m M_LL+IM + M_PL, as the Steel Bridge app). In every "M_LL" / "V_LL" of the Analysis, Stresses, Flexure, Shear and Rating tabs (the Steel Bridge app also rates with PL in LL+IM). Not in the fatigue check (fatigue truck only, 3.6.1.4.1) nor in the live-load deflection (vehicular load, 2.5.2.6.2). The owner\'s design load multiplier m, where there is one, multiplies the whole term.' }, q.Mhl + q.Mmid);
    add({ id: 'pl.VLLPL', label: c2 + 'Live load shear at the support the checks take: HL-93 with IM and DF, plus the pedestrian load', sym: 'V_{LL+IM+PL}', eq: 'V_{LL+IM} + V_{PL}', sub: `${n(q.Vhl, 2)} + ${n(q.Vsup, 2)}`, value: q.Vhl + q.Vsup, unit: 'kip', d: 2, ref: A10 + 'Art. 3.6.1.6, Table 3.4.1-1' }, q.Vhl + q.Vsup);
  }
  /* note(K, R): the worked steps of a tab (kit.done()) with, on every step that takes the live load (M_LL, V_LL, f_LL in its equation or
     symbol), the note that it includes the pedestrian load, with the § of its derivation (CLAUDE.md §6). No pedestrian load: K itself. */
  const NOTE = 'LL+IM here includes the pedestrian live load (§ld.pl.MLLPL, Loads & LLDF tab).';
  function note(K, R) {
    if (W.PSBUT) K = W.PSBUT.note(K, R);   // UT-N: the steps that take DC1 also say that it includes the noncomposite utilities (engine/ut.js); none: K itself
    const q = R && R.pl; if (!q || q.mode === 'ext' || !K || !Array.isArray(K.steps)) return K;
    const re = /[MVf]_\{LL|M_\{u|V_\{u|M_\{s,I/;
    K.steps = K.steps.map(s => (re.test(s.eq || '') || /[MVf]_\{LL/.test(s.sym || '')) && !/ld\.pl\./.test(s.note || '') && !/^(ld|dk|hn)\./.test(s.id) && !/(^|\.)veh\d/.test(s.id) ? Object.assign({}, s, { note: (s.note ? s.note + ' ' : '') + NOTE }) : s);
    return K;
  }
  /* mPart(R, kind, x) (PLM, 2026-12-01): the pedestrian part of a live-load value the worked steps show as m M_LL+IM + M_PL (kind 'Mpos' /
     'Mneg' kip-in, 'Vpos' / 'Vneg' / 'Vx' kip at x; 'pier' kip-ft of the pier object x = R.cont.pier); 0 when the owner multiplier is 1 or the
     girder has no pedestrian load (the steps then show m M_LL as before) */
  function mPart(R, kind, x) {
    const q = R && R.pl, o = R && R.own; if (!q || !q.part || !o || !(o.mLL > 0) || o.mLL === 1) return 0;
    if (kind === 'pier') return x && q.pierPL ? q.pierPL(x) : 0;
    const f = q.part[kind]; return f ? f(x) : 0;
  }
  /* VplAt(R, x): the pedestrian part of the engine's shear envelope at x of a simple span (kip), 0 without PL (engine/worked-strength.js) */
  /* VllAt(R, x) (RSW): the engine's simple-span LL+IM (+ PL) shear envelope at x (kip): R.VLL (L − x_m)/L + the pedestrian part, or with the two
     cases of RIDOT BDM 3.4.1.1.1 (R.swCases) the value of the case taken at x (engine/worked-strength.js) */
  function VllAt(R, x) { const C = R && R.swCases, L = R.L, xm = Math.min(x, L - x); if (C && C.at) { const q = C.at('Vx', x); if (q) return q.v; } return R.VLL * (L - xm) / L * (R.vTaper ? R.vTaper.at(x) : 1) + VplAt(R, x); }
  function VplAt(R, x) { const q = R && R.pl; if (!q || q.mode !== 'simple') return 0; const xm = Math.min(x, q.L - x); return q.w * (q.L - xm) * (q.L - xm) / (2 * q.L); }
  W.PSBPL = { NOTE, note, EDITS, MEDITS, mPart, LANE, WARN_EXT, engine, channels, cVof, run, steps, areas, at, wOf, VplAt, VllAt };
})();
