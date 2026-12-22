/* apps/ps-bridge/engine/lldf-lever.js — LV-3: the lever rule of AASHTO LRFD 10th Ed. Art. 4.6.2.2 for I-girders and bulb tees (cross-section
   type (k)) with three girders (N_b = 3) or a girder spacing above the range of the equations (S > 16.0 ft) (window.PSBLldfLever). Classic
   script, no DOM. Created 2026-12-01 (engineer, 2026-12-01: "fix the PS app LLDF mismatch (N_b = 3 interior shear; S > 16 ft lever rule)
   in a PS app PR"; fixlog/ps-bridge.md LV-3). Found by the audit of the PS app against lldf.html (shared/lldf.js SharedLLDF.computeBridge).

   Code (cited, not copied): AASHTO LRFD 10th Ed. (2024)
     Art. 4.6.2.2.1           beam spacing beyond the range of applicability of the tables of 4.6.2.2.2 and 4.6.2.2.3: the live load on
                              each beam is the reaction of the loaded lanes by the lever rule; Fig. C4.6.2.2.1-1 (three girders: the
                              notional hinge over the middle girder, which the lever rule below is: the deck hinged over every girder)
     Table 4.6.2.2.2b-1       interior moment, type (k), N_b = 3: the lesser of the equation and the lever rule
     Table 4.6.2.2.3a-1       interior shear, type (k), N_b = 3: the lever rule (one lane and two or more lanes)
     Table 4.6.2.2.2d-1       exterior moment, two or more lanes, N_b = 3: the lesser of e g_interior and the lever rule
     Table 4.6.2.2.3b-1       exterior shear, two or more lanes, N_b = 3: the lever rule
     Table 3.6.1.1.2-1        the multiple presence factor m of the lever rule (1.20, 1.00, 0.85, 0.65); Art. 3.6.1.1.1 N_L, lane width
   The rules and the lever rule are the shared engine's (shared/lldf.js memberDF, leverConfig, leverMulti, geometry, the lldf.html results,
   called here, not copied): the truck train (6 ft wheel lines, 4 ft between adjacent trucks, wheels 2 ft from each traffic face) slides
   across the clear roadway; one lane: m = 1.2; two or more: the governing number of trucks N = 2 … N_L with its m.
     interior girder:  N_b = 3:   g_M1 = min(eq., lever 1 lane), g_M2 = min(eq., lever 2+), g_V1 = lever 1 lane, g_V2 = lever 2+
                       S > 16 ft: g_M1 = g_V1 = lever 1 lane, g_M2 = g_V2 = lever 2+
     exterior girder:  the two-or-more-lanes term e_M g_M2 / e_V g_V2 is replaced by  N_b = 3: min(e_M g_M2, lever 2+) / lever 2+;
                       S > 16 ft: lever 2+ / lever 2+. The one-lane lever rule and the rigid section (4.6.2.2.2d) as before.
   The fatigue factor: the engine's (interior: g_M1 / 1.2; exterior: max(lever, rigid 1 lane) / 1.2), with g_M1 the value above.

   AN ENGINE CHANGE MADE APP-SIDE (CLAUDE.md §4), as engine/rigid.js and engine/lldf-fg.js: the moved engine (engine/pbd-*.js, verbatim,
   frozen) is NOT edited. run(inp, inner) calls inner(inp) with the global distFactors wrapped for that call (restored after): the engine's
   own distFactors, then adjust() here; lldf-fg.js (types f / g), rigid.js (PS-19, which takes the two-or-more-lanes term df.lv.tM / tV)
   and lldf-opt.js (LL-O) wrap it in turn (engine/holddown.js). engine/design.js adds inputs.lever ONLY when the bridge has 2 or more
   girders, all its bays entered, and this line has N_b = 3 or S > 16 ft (or LL-O's interior comparison spacing is > 16 ft): every other
   girder's inputs, and so every result, are byte-identical to before. NEXT beams (the engine's own types (i) / (j)) and box beams / deck
   slabs (types f / g, lldf-fg.js) are not changed.

   forInputs(P, g, o, lineS, deOf) -> null | { Nb, spacings, OL, OR, rL, rR, j, jInt } (engine/design.js one(); o: the inputs so far)
   adjust(df, inp, g, cp) -> df with df.lv = { rule, n3, wide, j, ext, eq, l1, l2, geo, p, (exterior) tM0, tV0, tM, tV }
   run(inp, inner) -> the engine result (inner(inp) when inputs.lever is absent)
   steps(add, inp, R, h): the worked steps (kit 'ld': ids ld.lv.*; Loads & LLDF tab and Report). label(R): the method text. */
(function () {
  'use strict';
  const W = typeof window !== 'undefined' ? window : globalThis;
  const A10 = 'AASHTO LRFD 10th Ed. ';
  const isNum = v => typeof v === 'number' && isFinite(v);
  const SMAX = 16.0;   // Tables 4.6.2.2.2b-1 / 4.6.2.2.3a-1, type (k): 3.5 ≤ S ≤ 16.0 ft (shared/lldf.js memberDF: tooWide = S > 16.0)
  /* forInputs(P, g, o, lineS, deOf): inputs.lever of girder line g, or null where nothing changes */
  function forInputs(P, g, o, lineS, deOf) {
    const x = P && P.xs, nb = x && x.nb, B = (x && x.bays) || [];
    if (!(Number.isInteger(nb) && nb >= 2) || B.length !== nb - 1 || !B.every(v => isNum(+v) && +v > 0)) return null;
    const S = +lineS(P, g), ext = g === 1 || g === nb;
    let jInt = -1, Smax = -Infinity; for (let k = 2; k <= nb - 1; k++) { const s = +lineS(P, k); if (isNum(s) && s > Smax) { Smax = s; jInt = k - 1; } }
    // LLSH-K (2026-12-11, §4): every line of a complete cross-section gets the record (engine/lldf-shared.js takes the factors of type (k)
    // from shared/lldf.js on it); WAS: only with N_b = 3, S > 16 ft or LL-O's interior comparison spacing > 16 ft
    const de0 = +((o.loads || {}).de) || 0, dL = deOf(P, 1), dR = deOf(P, nb), ohL = +x.ohL || 0, ohR = +x.ohR || 0;
    return { Nb: nb, spacings: B.map(Number), OL: ohL, OR: ohR, rL: ohL - (dL != null ? dL : de0), rR: ohR - (dR != null ? dR : de0), j: g - 1, jInt };
  }
  const FGof = () => W.PSBLldfFG;
  /* adjust(df, inp, g, cp): the engine's distFactors result df with the lever-rule rules for N_b = 3 / S > 16 ft (type (k) only) */
  function adjust(df, inp, g, cp) {
    const q = inp && inp.lever, SL = W.SharedLLDF;
    if (!df || df.sh || !q || !SL || df.isNext || df.fg || df.pci || (g && g.isNext)) return df;   // df.pci: PCINE-SDB-2 (PCI DB 06)
    const FG = FGof(); if (FG && FG.isFG && FG.isFG(g)) return df;
    const n3 = q.Nb === 3, wide = +inp.S > SMAX; if (!n3 && !wide) return df;
    const ext = !!df.ext, p = { Nb: q.Nb, spacings: q.spacings.slice(), OL: q.OL, OR: q.OR, rL: q.rL, rR: q.rR, truckGaps: [], ...(q.pedLane ? { pedLane: true } : {}) };   // RSW: case 2 of RIDOT BDM 3.4.1.1.1, the pedestrian load a loaded lane for m (shared/lldf.js p.pedLane); absent: as before
    const isExtJ = j => j === 0 || j === q.Nb - 1;
    const j = ext ? q.j : (isExtJ(q.j) ? q.jInt : q.j);
    if (!(j >= 0 && j < q.Nb) || isExtJ(j) !== ext || Math.abs(SL.memberSpacing(p, j) - (+inp.S)) > 1e-9) return df;
    const geo = SL.geometry(p), L1 = SL.leverConfig(p, geo, j, 1), L2 = SL.leverMulti(p, geo, j), wc = L => (L ? SL.steps.withC(p, geo, j, L) : null);
    const lv = { rule: n3 ? 'N_b = 3' : 'S > 16 ft', n3, wide, j, ext, S: +inp.S, l1: wc(L1), l2: wc(L2), p,
      geo: { Wdeck: geo.Wdeck, roadway: geo.roadway, NL: geo.NL, laneW: geo.laneW, twoHalf: geo.twoHalf, beamW: geo.beamW } };
    const g1 = L1 ? L1.df : null, g2 = L2 ? L2.df : null;
    if (!ext) {
      const eq = { m1: df.m1, m2: df.m2, v1: df.v1, v2: df.v2 }; let m1, m2, v1, v2;
      if (wide) { m1 = v1 = g1 != null ? g1 : 0; m2 = v2 = g2 != null ? g2 : 0; }
      else { m1 = g1 != null ? Math.min(eq.m1, g1) : eq.m1; m2 = g2 != null ? Math.min(eq.m2, g2) : eq.m2; v1 = g1 != null ? g1 : eq.v1; v2 = g2 != null ? g2 : eq.v2; }
      lv.eq = eq; const dfmRaw = Math.max(m1, m2), dfvRaw = Math.max(v1, v2);
      return Object.assign({}, df, { m1, m2, v1, v2, dfmRaw, dfvRaw, dfm: dfmRaw * df.skM, dfv: dfvRaw * df.skV, lv });
    }
    const tM0 = df.eM * df.m2, tV0 = df.eV * df.v2;
    const tM = wide ? (g2 != null ? g2 : 0) : (g2 != null ? Math.min(tM0, g2) : tM0), tV = wide ? (g2 != null ? g2 : 0) : (g2 != null ? g2 : tV0);
    Object.assign(lv, { tM0, tV0, tM, tV });
    const dfmRaw = Math.max(tM, df.lever, df.rigid), dfvRaw = Math.max(tV, df.lever, df.rigid);
    return Object.assign({}, df, { dfmRaw, dfvRaw, dfm: dfmRaw * df.skM, dfv: dfvRaw * df.skV, lv });
  }
  /* DE-1 (2026-12-01, engineer "only if AASHTO recommends"; §4): AASHTO LRFD 10th Ed. Art. 4.6.2.2.2d (and 4.6.2.2.3b, which applies it to
     shear): a negative d_e below the range of Table 4.6.2.2.2d-1 (−1.0 ≤ d_e ≤ 5.5 ft) should be limited to −1.0 ft. deLim(df, inp, g): the
     engine's type (k) exterior factors with d_e,lim = max(d_e, −1.0) in e_M = 0.77 + d_e/9.1 and e_V = 0.6 + d_e/10 only (the lever rule and
     the rigid section keep the actual d_e, as shared/lldf.js and NX-O1 engine/lldf-next.js); df.deLim = { de0, de, eM0, eV0 }. d_e ≥ −1.0, an
     interior girder, NEXT, a box beam or a deck slab: df itself. It sits innermost (before adjust() and engine/rigid.js, which take df.eM). */
  const DE_MIN = -1.0;
  const needDE = inp => !!(inp && inp.loads && inp.loads.pos === 'exterior' && (+inp.loads.de || 0) < DE_MIN - 1e-12);
  function deLim(df, inp, g) {
    if (!df || df.sh || !df.ext || df.isNext || df.fg || df.pci || (g && g.isNext) || !needDE(inp)) return df;   // df.sh: LLSH-K, shared/lldf.js limits d_e itself
    const FG = FGof(); if (FG && FG.isFG && FG.isFG(g)) return df;
    const de0 = +inp.loads.de, eM = 0.77 + DE_MIN / 9.1, eV = 0.6 + DE_MIN / 10;
    const dfmRaw = Math.max(eM * df.m2, df.lever, df.rigid), dfvRaw = Math.max(eV * df.v2, df.lever, df.rigid);
    return Object.assign({}, df, { eM, eV, dfmRaw, dfvRaw, dfm: dfmRaw * df.skM, dfv: dfvRaw * df.skV, deLim: { de0, de: DE_MIN, eM0: df.eM, eV0: df.eV, dfm0: df.dfm, dfv0: df.dfv } });
  }
  /* run(inp, inner): inner(inp) with the global distFactors adjusted (DE-1 d_e limit, then the lever rule); inner(inp) itself without
     inputs.lever, without an exterior d_e below −1.0 ft and without TS0 (no deck slab on a skewed bridge, engine/lldf-shared.js noSlab) */
  // wantsRun(inp): the wrapper is needed: the lever rule, an exterior d_e below −1.0 ft, or RIDOT case 2's d_e below −1.0 ft (#1783: the
  // envelope run carries inputs.swEnv.de2; engine/ridotsw.js cases() calls W.distFactors with it inside this run, each call decides)
  const wantsRun = inp => !!inp && (!!inp.lever || !!(W.PSBLldfShared && W.PSBLldfShared.noSlabOn(inp)) || needDE(inp) || (inp.loads && inp.loads.pos === 'exterior' && !!inp.swEnv && (+inp.swEnv.de2) < DE_MIN - 1e-12));
  function run(inp, inner) {
    if (!wantsRun(inp)) return inner(inp);
    const orig = W.distFactors;
    const SH = W.PSBLldfShared, base = SH ? (i, g, cp) => SH.adjust(orig(i, g, cp), i, g, cp) : orig;   // LLSH-K: type (k) from shared/lldf.js, innermost
    W.distFactors = function (i, g, cp) { return adjust(deLim(base(i, g, cp), i, g), i, g, cp); };
    try { return inner(inp); } finally { W.distFactors = orig; }
  }
  /* label(R): the method text for the tables ('' when the rules do not apply) */
  function label(R) { const q = R && R.df && R.df.lv; return q ? `lever rule (${q.rule})` : ''; }
  const TB = q => q.n3 ? (q.ext ? 'Tables 4.6.2.2.2d-1, 4.6.2.2.3b-1, N_b = 3' : 'Tables 4.6.2.2.2b-1, 4.6.2.2.3a-1, N_b = 3') : 'Art. 4.6.2.2.1, S > 16.0 ft';
  /* steps(add, inp, R, h): the worked steps of the lever rule (ids lv.*), after the interior equations (steps g_M1 … g_V2) */
  function steps(add, inp, R, h) {
    const df = R && R.df, q = df && df.lv; if (!q) return;
    const n = h.n, G = q.geo, p = q.p, ref = A10 + TB(q);
    if (q.n3) add({ id: 'lv.Nb', label: `Three girders: lever rule (${q.ext ? 'Tables 4.6.2.2.2d-1 and 4.6.2.2.3b-1' : 'Tables 4.6.2.2.2b-1 and 4.6.2.2.3a-1'}, N_b = 3)`, sym: 'N_{b}', value: 3, unit: '', d: 0, ref,
      note: q.ext ? 'Two or more lanes: moment the lesser of e g_interior and the lever rule; shear the lever rule. One lane: the lever rule (as for every N_b); the rigid section as before.'
        : 'Moment: the lesser of the equation and the lever rule (one lane, two or more lanes); shear: the lever rule. The deck is taken hinged over the middle girder (Fig. C4.6.2.2.1-1).' + (q.wide ? ' The spacing is also above 16.0 ft: the lever rule alone (Art. 4.6.2.2.1).' : '') });
    if (q.wide) add({ id: 'lv.S', label: 'Girder spacing above the range of the equations: lever rule (Art. 4.6.2.2.1, S > 16.0 ft)', sym: 'S', value: q.S, unit: 'ft', d: 3, ref: A10 + 'Art. 4.6.2.2.1; Tables 4.6.2.2.2b-1, 4.6.2.2.3a-1 (3.5 ≤ S ≤ 16.0 ft)',
      note: q.ext ? 'Two or more lanes, moment and shear: the lever rule (the e factor rides on an interior equation that does not apply). One lane: the lever rule; the rigid section as before.' : 'Moment and shear, one lane and two or more lanes: the reaction of the loaded lanes by the lever rule.' });
    add({ id: 'lv.W', label: 'Lever rule: deck width out to out', sym: 'W', eq: 'o_{L} + \\sum S + o_{R}', sub: `${n(p.OL, 2)} + ${n(G.beamW, 2)} + ${n(p.OR, 2)}`, value: G.Wdeck, unit: 'ft', d: 2, ref: A10 + 'Art. 4.6.2.2.1',
      note: 'The overhangs and bays of the Cross-section tab.' }, p.OL + G.beamW + p.OR);
    add({ id: 'lv.w', label: 'Lever rule: clear roadway between the live-load traffic faces', sym: 'w', eq: 'W - r_{L} - r_{R}', sub: `${n(G.Wdeck, 2)} - ${n(p.rL, 2)} - ${n(p.rR, 2)}`, value: G.roadway, unit: 'ft', d: 2, ref: A10 + 'Art. 3.6.1.1.1',
      note: 'r = the overhang − d_e on each side (the traffic face from the deck edge; d_e as on the Loads & LLDF tab, PS-20).' }, G.Wdeck - p.rL - p.rR);
    add({ id: 'lv.NL', label: 'Lever rule: number of design lanes', sym: 'N_{L}', eq: G.twoHalf ? '2\\ \\text{(20 ft} \\le w \\le \\text{24 ft)}' : '\\text{INT}(w/12)', sub: G.twoHalf ? '' : `\\text{INT}(${n(G.roadway, 2)}/12)`, value: G.NL, unit: '', d: 0, ref: A10 + 'Art. 3.6.1.1.1',
      note: (G.twoHalf ? `Two lanes, each half the roadway (${n(G.laneW, 2)} ft). ` : '') + 'The lever rule loads 1 to N_L trucks (6 ft wheel lines, 4 ft between adjacent trucks, wheels 2 ft or more from each traffic face), each placed for the largest reaction.' }, G.twoHalf ? 2 : Math.max(1, Math.floor(G.roadway / 12)));
    const lev = (id, L, what) => { if (!L) { add({ id: id + '.g', label: `Lever rule, ${what}: the trucks do not fit on the roadway`, sym: 'g', value: 0, unit: '', d: 4, ref: A10 + 'Art. 3.6.1.1.1', note: 'Not counted.' }); return; }
      add({ id: id + '.R', label: `Lever rule, ${what} (${L.N} truck${L.N > 1 ? 's' : ''}, wheels at ${L.wheels.map(v => n(v, 2)).join(', ')} ft from the left deck edge): G${q.j + 1} reaction per wheel-line pair`, sym: 'R', eq: '\\sum 0.5\\,c_{i}', sub: L.c.map(c => `0.5(${n(c, 3)})`).join(' + '), value: L.R, unit: 'lanes', d: 4, ref: A10 + 'Art. 4.6.2.2.1, C4.6.2.2.1',
        note: 'c_i: the reaction of G' + (q.j + 1) + ' for a unit load at wheel line i, the deck hinged over every girder (simple spans between the girders, the overhang cantilevered).' }, L.c.reduce((s, c) => s + 0.5 * c, 0));
      add({ id: id + '.g', label: `Lever rule with the multiple presence factor, ${what}`, sym: id === 'lv.l1' ? 'g_{lever,1}' : 'g_{lever,2}', eq: 'm\\,R', sub: `${n(L.m, 2)}(${n(L.R, 4)})`, value: L.df, unit: '', d: 4, ref: A10 + 'Table 3.6.1.1.2-1' }, L.m * L.R); };
    lev('lv.l1', q.l1, 'one lane');
    lev('lv.l2', q.l2, `two or more lanes (the governing number of trucks, 2 to ${G.NL})`);
    const l1 = q.l1 ? q.l1.df : null, l2 = q.l2 ? q.l2.df : null;
    if (!q.ext) {
      const e = q.eq, T2b = A10 + (q.wide ? 'Art. 4.6.2.2.1' : 'Table 4.6.2.2.2b-1, N_b = 3'), T3a = A10 + (q.wide ? 'Art. 4.6.2.2.1' : 'Table 4.6.2.2.3a-1, N_b = 3');
      const one = (id, lab, sym, eqv, lvv, val, minOf, T) => {
        if (q.wide || !minOf) add({ id, label: `${lab}: lever rule (${q.wide ? 'Art. 4.6.2.2.1, S > 16 ft' : 'Table 4.6.2.2.3a-1, N_b = 3'})`, sym, eq: lvv == null ? '' : sym.includes('1') ? 'g_{lever,1}' : 'g_{lever,2}', sub: '', value: val, unit: '', d: 4, ref: T,
          note: lvv == null ? `The trucks do not fit: the equation (${n(eqv, 4)}) is kept.` : `The equation (${n(eqv, 4)}) is not used.` }, lvv == null ? eqv : lvv);
        else add({ id, label: `${lab}: the lesser of the equation and the lever rule (Table 4.6.2.2.2b-1, N_b = 3)`, sym, eq: lvv == null ? '' : `\\min(${sym.includes('1') ? 'g_{M1}, g_{lever,1}' : 'g_{M2}, g_{lever,2}'})`, sub: lvv == null ? '' : `\\min(${n(eqv, 4)}, ${n(lvv, 4)})`, value: val, unit: '', d: 4, ref: T,
          note: lvv == null ? 'The trucks do not fit: the equation is kept.' : '' }, lvv == null ? eqv : Math.min(eqv, lvv));
      };
      one('lv.m1', 'Interior moment DF used, one lane', 'g_{M1,used}', e.m1, l1, df.m1, true, T2b);
      one('lv.m2', 'Interior moment DF used, two or more lanes', 'g_{M2,used}', e.m2, l2, df.m2, true, T2b);
      one('lv.v1', 'Interior shear DF used, one lane', 'g_{V1,used}', e.v1, l1, df.v1, false, T3a);
      one('lv.v2', 'Interior shear DF used, two or more lanes', 'g_{V2,used}', e.v2, l2, df.v2, false, T3a);
    } else {
      const T2d = A10 + (q.wide ? 'Art. 4.6.2.2.1' : 'Table 4.6.2.2.2d-1, N_b = 3'), T3b = A10 + (q.wide ? 'Art. 4.6.2.2.1' : 'Table 4.6.2.2.3b-1, N_b = 3');
      if (q.wide || l2 == null) add({ id: 'lv.tM', label: `Exterior moment, two or more lanes: lever rule (${q.wide ? 'Art. 4.6.2.2.1, S > 16 ft' : 'Table 4.6.2.2.2d-1, N_b = 3'})`, sym: 'g_{M2,ext}', eq: l2 == null ? 'e_{M}\\,g_{M2}' : 'g_{lever,2}', sub: l2 == null ? `${n(df.eM, 4)}(${n(df.m2, 4)})` : '', value: q.tM, unit: '', d: 4, ref: T2d,
        note: l2 == null ? (q.wide ? 'Two trucks do not fit on the roadway: 0.' : 'Two trucks do not fit on the roadway: e g_interior is kept.') : `e_M g_M2 = ${n(q.tM0, 4)} is not used.` }, l2 == null ? (q.wide ? 0 : q.tM0) : l2);
      else add({ id: 'lv.tM', label: 'Exterior moment, two or more lanes: the lesser of e g_interior and the lever rule (Table 4.6.2.2.2d-1, N_b = 3)', sym: 'g_{M2,ext}', eq: '\\min(e_{M}\\,g_{M2},\\ g_{lever,2})', sub: `\\min(${n(df.eM, 4)}(${n(df.m2, 4)}), ${n(l2, 4)})`, value: q.tM, unit: '', d: 4, ref: T2d }, Math.min(df.eM * df.m2, l2));
      add({ id: 'lv.tV', label: `Exterior shear, two or more lanes: lever rule (${q.wide ? 'Art. 4.6.2.2.1, S > 16 ft' : 'Table 4.6.2.2.3b-1, N_b = 3'})`, sym: 'g_{V2,ext}', eq: l2 == null ? (q.wide ? '' : 'e_{V}\\,g_{V2}') : 'g_{lever,2}', sub: l2 == null && !q.wide ? `${n(df.eV, 4)}(${n(df.v2, 4)})` : '', value: q.tV, unit: '', d: 4, ref: T3b,
        note: l2 == null ? 'Two trucks do not fit on the roadway.' : `e_V g_V2 = ${n(q.tV0, 4)} is not used.` }, l2 == null ? (q.wide ? 0 : q.tV0) : l2);
    }
  }
  W.PSBLldfLever = { SMAX, forInputs, adjust, run, label, steps, DE_MIN, needDE, deLim, wantsRun };
})();
