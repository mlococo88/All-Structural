/* apps/ps-bridge/engine/ridotsw.js — RSW: the two live-load cases of RIDOT BDM 3.4.1.1.1 with a mountable sidewalk (window.PSBRidotSW).
   Classic script, no DOM. Created 2026-12-01 (engineer: "PS RIDOT two-case sidewalk check (after #1730)"; item 3b; fixlog/ps-bridge.md RSW).
   Mirrors the Steel Bridge app (#1730: apps/steel-bridge/engine/loads.js cases(), engine/analysis.js the envelope and rateView, shared/lldf.js
   p.pedLane), with the engineer's answers to #1730 (Q1-Q6, 2026-11-26) and of 2026-12-01 (N_L from each case's roadway; m on HL-93 only, not
   on PL; the pedestrian load a loaded lane for m in the lever rule and the rigid section; the approximate equations keep m built in).

   Code (cited, paraphrased, not copied):
     RIDOT Bridge Design Manual (April 2026) 3.4.1.1.1  the design lanes from the clear roadway between curbs; with a sidewalk two cases are
                    investigated and the more conservative is used: (1) the lanes from the whole roadway width, the sidewalk counted as
                    travelled way, no pedestrian load; (2) the lanes from the curb-to-curb width, the pedestrian load on the sidewalk.
     RIDOT BDM 3.4.1.1.2  m is in the approximate equations (not applied again), 1.2 removed for fatigue; the pedestrian load is a loaded
                    lane for m (AASHTO LRFD C3.6.1.1.2).
     AASHTO LRFD 10th Ed. (2024) Art. 3.6.1.1.1 (N_L = INT(w/12); 20 to 24 ft: two lanes), 3.6.1.1.2 and Table 3.6.1.1.2-1 (m), 3.6.1.6
                    (no pedestrian load where vehicles can mount the sidewalk), 4.6.2.2.2d (lever rule, Eq. C4.6.2.2.2d-1 rigid section),
                    2.5.2.6.2 (deflection: vehicles only); MBE 4th Ed. 6A.4.2.

   Applies (forInputs, engine/design.js one()): owner RIDOT, the cross-section barriers (P.xs.dl), a sidewalk that is mountable
   (PSBBridgeDL.mountable: no thicker than the mountable curb height xs.dl.mountH, blank = 8 in) and wider than its deck edge's traffic face,
   on an exterior girder line or a line with a pedestrian load. Then inputs.ridotSW = the two cases' faces, roadways, N_L and d_e, and the
   engine inputs take case 1 (loads.de = d_e,1, loads.NL = N_L,1). Distribution factors or live load entered, or imported demands: not
   worked (inputs.ridotSW = { na }, the inputs as before, a design warning).

   run(inp, inner) (engine/holddown.js, around the PL / UT chain): two runs of the chain:
     Renv = inner(inp + swEnv): engine/pl.js's copy of computeAll with, per live-load channel and station x, the case with the larger factored
       live load m LL+IM + PL (negative channels: the more negative; a tie keeps case 1): case 1 = the engine's channel (DF of case 1, no
       PL); case 2 = r ch + PL, r = DF_2 / DF_1 (moment r_M, shear r_V; the HL-93 per-lane effects do not depend on the case). DF_2 = the app's
       own distribution factors (W.distFactors as installed for the run: the engine, PS-35, PS-19, LL-O) of case 2's d_e and N_L, then
       pedAdjust where the line takes w_PL. The value taken and its pedestrian part go on, so PLM's m X − (m − 1) X_PL stays right.
     R1 = inner(inp without PL): the load rating (Q6: case 1's factors, no pedestrian load, at every station): R.rating, svcRating, shrRating,
       vehRatings copied from it; R.rate1 (not enumerable) for the rating along the span and its steps (rateView).
     Fatigue and the live-load deflection (no pedestrian load): the larger of case 1 and case 2 without the pedestrian lane (DF_2u). With
       a smaller d_e and no more lanes, case 2's are not larger for an I-girder (the lever rule, e g_M2 and the rigid section all grow with
       d_e), so case 1's are kept; where DF_2u is larger, a third run with case 2's inputs gives those checks (run2u).
   pedAdjust(df, inp): the exterior I-girder factors with the pedestrian load as one more loaded lane (lever rule: one lane + PL = 2 lanes,
     m = 1.00; rigid section: n lanes + PL, m of n + 1 lanes); the approximate equations, df.lever and df.rigid1 (fatigue) unchanged.
   steps(add, inp, R, h) (Loads & LLDF tab, ids ld.sw.*), anSteps(add, inp, R, h) (Analysis tab, ids an.sw.*), rateView(R), naText(q). */
(function () {
  'use strict';
  const W = typeof window !== 'undefined' ? window : globalThis;
  const CITE = 'RIDOT BDM (April 2026) 3.4.1.1.1', A10 = 'AASHTO LRFD 10th Ed. ';
  const MPF = [1.2, 1.0, 0.85, 0.65], mpf = k => MPF[Math.min(Math.max(k, 1), 4) - 1];
  const isNum = v => typeof v === 'number' && isFinite(v);
  const SD = { L: 'left', R: 'right' };
  /* lanes(w): N_L of a roadway w (ft), AASHTO 3.6.1.1.1 as the Steel Bridge app (shared/lldf.js geometry) */
  function lanes(w) { const two = w >= 20 - 1e-9 && w <= 24 + 1e-9; return { NL: two ? 2 : Math.max(1, Math.floor(w / 12)), two }; }
  /* geometry(P): the two cases of the bridge, or null (not RIDOT, no barriers, no mountable sidewalk wider than its deck edge face) */
  function geometry(P) {
    const DL = W.PSBBridgeDL, x = P && P.xs, q = x && x.dl; if (!DL || !q || !DL.mountable || !P.base || P.base.owner !== 'RIDOT') return null;
    const sides = ['L', 'R'].filter(s => DL.mountable(P, s) && +((q['sw' + s] || {}).w) > DL.edgeFace(P, s).f + 1e-9); if (!sides.length) return null;
    const Wd = DL.deckWidth(P), r = c => ({ L: DL.llFace(P, 'L', c), R: DL.llFace(P, 'R', c) }), r0 = r(), r1 = r(1), r2 = r(2);
    const w1 = Wd - r1.L - r1.R, w2 = Wd - r2.L - r2.R, n1 = lanes(w1), n2 = lanes(w2);
    return { sides, mH: DL.mountH(P), Wd, r0, r1, r2, w1, w2, NL1: n1.NL, NL2: n2.NL, two1: n1.two, two2: n2.two,
      fence: sides.filter(s => isNum((q['sw' + s] || {}).fenceX) && q['sw' + s].fenceX > 0), t: { L: +((q.swL || {}).t), R: +((q.swR || {}).t) }, sw: { L: +((q.swL || {}).w) || 0, R: +((q.swR || {}).w) || 0 } };
  }
  /* forInputs(P, g, o): inputs.ridotSW of girder line g (o: its engine inputs so far), or null */
  function forInputs(P, g, o) {
    const G = geometry(P); if (!G) return null;
    const nb = P.xs.nb, ext = g === 1 || g === nb, side = g === nb && g !== 1 ? 'R' : 'L', wPL = o.pl && +o.pl.w > 0 ? +o.pl.w : 0;
    if (!ext && !(wPL > 0)) return null;
    const oh = +(side === 'R' ? P.xs.ohR : P.xs.ohL), ld = o.loads || {};
    const out = Object.assign({}, G, { ext, side, wPL, ped: wPL > 0, deBase: +ld.de, NLin: +ld.NL, de1: ext ? oh - G.r1[side] : null, de2: ext ? oh - G.r2[side] : null, oh });
    if (!ld.dfAuto || !ld.llAuto) out.na = !ld.llAuto ? 'll' : 'df';
    return out;
  }
  /* apply(o): the engine inputs take case 1 (d_e,1 on an exterior line, N_L,1); none when not worked */
  function apply(o) { const q = o && o.ridotSW; if (!q || q.na) return o; o.loads = Object.assign({}, o.loads, { NL: q.NL1 }, q.ext ? { de: q.de1 } : {});
    if (o.lever) { q.leverBase = { rL: o.lever.rL, rR: o.lever.rR }; o.lever = Object.assign({}, o.lever, { rL: q.r1.L, rR: q.r1.R }); }   // LV-3's lever rule on case 1's faces
    return o; }
  /* revert(o): imported demands (engine/design.js withDemands): not worked; the inputs as before (the base d_e and the entered N_L) */
  function revert(o) { const q = o && o.ridotSW; if (!q || q.na) return o; o.loads = Object.assign({}, o.loads, { NL: q.NLin }, q.ext ? { de: q.deBase } : {}); if (o.lever && q.leverBase) o.lever = Object.assign({}, o.lever, q.leverBase); o.ridotSW = Object.assign({}, q, { na: 'ext' }); return o; }
  const NA = { ll: 'the live load is entered (Loads tab)', df: 'the distribution factors are entered (Loads tab)', ext: 'the demands are imported (a MIDAS file or a custom table)' };
  const naText = q => `${CITE}: the two live-load cases with the mountable sidewalk are not worked for this girder because ${NA[q.na] || q.na}; the live load is used as entered, with the pedestrian load where the line takes one. Check the two cases by hand (case 1: lanes over the sidewalk, no pedestrian load; case 2: curb-to-curb lanes with the pedestrian load).`;

  /* lines(inp): the girder lines (ft) and this line's index for the rigid section: PS-19's real lines, else N_b at the spacing S (the engine) */
  function lines(inp) {
    const q = inp.rigidX; if (q && Array.isArray(q.x)) return { x: q.x.slice(), g: q.g };
    const Nb = Math.max(2, Math.round(+inp.nGirders || 2)), S = +inp.S, x = []; for (let i = 0; i < Nb; i++) x.push(i * S); return { x, g: 1 };
  }
  /* rigidPed(x, g, de, NL): Eq. C4.6.2.2.2d-1 with the pedestrian load as one more loaded lane: n = 1 .. N_L vehicle lanes, m of n + 1 */
  function rigidPed(x, g, de, NLin) {
    const Nb = x.length, xbar = x.reduce((a, v) => a + v, 0) / Nb, Xext = Math.abs(x[g - 1] - xbar), sumX2 = x.reduce((a, v) => a + (v - xbar) * (v - xbar), 0);
    const NLmax = Math.min(Math.max(Math.round(+NLin || 1), 1), 4), trials = []; let R = 0, RNL = 0;
    for (let n = 1; n <= NLmax; n++) { let sumE = 0; for (let j = 0; j < n; j++) sumE += Xext + de - 5 - 12 * j; const m = mpf(n + 1), r = m * (n / Nb + Xext * sumE / sumX2); trials.push({ n, m, sumE, r }); if (r > R) { R = r; RNL = n; } }
    return { R, NL: RNL, Xext, sumX2, Nb, trials };
  }
  /* pedAdjust(df, inp): see the header; only an exterior I-girder / bulb tee (not NEXT, not types f / g) with computed factors */
  function pedAdjust(df, inp) {
    if (df && df.ext && df.nx && df.nx.ext) return pedNext(df);   // NX-1: a NEXT F's exterior stem (lever rule, rigid section: m explicit)
    if (!df || !df.ext || df.isNext || df.fg || df.pci) return df;   // df.pci: PCINE-SDB-2 (PCI DB 06)
    const de = +inp.loads.de || 0, R1 = df.lever / 1.2, lev = 1.0 * R1, L = lines(inp);
    // LLSH-BC (2026-12-11, engine/lldf-shared.js): a spread box beam (type b / c) has no rigid-section check; its two-or-more-lanes term is df.tM / df.tV
    const rg = df.bc ? { R: 0, NL: 0, trials: [], Xext: 0, sumX2: 0, Nb: L.x.length } : rigidPed(L.x, L.g, de, inp.loads.NL);
    // NL1 (2026-12-02, engine/rigid.js oneLane): one vehicle lane (N_L = 1): the two-or-more-lanes term e g_2 is not a candidate (the lever
    // rule and the rigid section with the pedestrian lane are); else as before
    const tM = df.nl1 ? 0 : df.bc ? df.tM : df.lv ? df.lv.tM : df.eM * df.m2, tV = df.nl1 ? 0 : df.bc ? df.tV : df.lv ? df.lv.tV : df.eV * df.v2;   // LV-3 (N_b = 3, S > 16 ft): its two-or-more-lanes term (the shared lever rule, with the pedestrian lane: inputs.lever.pedLane), as engine/rigid.js
    const dfmRaw = Math.max(tM, lev, rg.R), dfvRaw = Math.max(tV, lev, rg.R);
    let dfm = dfmRaw * df.skM, dfv = dfvRaw * df.skV; const o = df.opt, pol = {};
    if (o && o.extMin && o.int) { if (o.int.dfm > dfm) { dfm = o.int.dfm; pol.M = true; } if (o.int.dfv > dfv) { dfv = o.int.dfv; pol.V = true; } }   // LL-O (a): not less than the interior girder
    return Object.assign({}, df, { dfmRaw, dfvRaw, dfm, dfv, ped: { tM, tV, R1, lever: lev, rigid: rg.R, rigidNL: rg.NL, trials: rg.trials, Xext: rg.Xext, sumX2: rg.sumX2, Nb: rg.Nb, pol, base: { dfmRaw: df.dfmRaw, dfvRaw: df.dfvRaw, dfm: df.dfm, dfv: df.dfv } } });
  }
  /* pedNext(df) (a NEXT F exterior beam, engine/lldf-next.js NX-1: g_beam = g_ext,stem + g_int,stem): the exterior stem's lever rule (one lane
     + PL: m = 1.00, R0 the stem's reaction) and rigid section over the 2 N_b stems (n lanes + PL: m of n + 1, NX-1's e and Σx²) with the
     pedestrian lane; e_M g_M2 (NX-O1's limited d_e,st) and the interior stem unchanged; the beam's lever / rigid1 (fatigue) unchanged */
  function pedNext(df) {
    // NL1-FG (2026-12-03, §4; engine/lldf-next.js): case 2's roadway of one vehicle lane (df.nl1): e g_M2 / e g_V2 is not a candidate, the
    // rigid section is tried with one vehicle lane only, and the interior stem takes its one-lane factors g_M1 / g_V1; else as before
    const q = df.nx, one = !!df.nl1, eMg = one ? 0 : q.eMg, eVg = one ? 0 : q.eVg, gMi = one ? q.m1 : q.gMi, gVi = one ? q.v1 : q.gVi;
    const lev = 1.0 * q.R0, trials = q.trials.filter(t => !one || t.NL === 1).map(t => { const m = mpf(t.NL + 1); return { n: t.NL, m, sumE: t.sumE, r: m * (t.NL / q.Nst + q.Xext * t.sumE / q.sumX2) }; });
    let rig = 0, rigNL = 0; trials.forEach(t => { if (t.r > rig) { rig = t.r; rigNL = t.n; } });
    const gMe = Math.max(eMg, lev, rig), gVe = Math.max(eVg, lev, rig), dfmRaw = gMe + gMi, dfvRaw = gVe + gVi;
    let dfm = dfmRaw * df.skM, dfv = dfvRaw * df.skV; const o = df.opt, pol = {};
    if (o && o.extMin && o.int) { if (o.int.dfm > dfm) { dfm = o.int.dfm; pol.M = true; } if (o.int.dfv > dfv) { dfv = o.int.dfv; pol.V = true; } }
    return Object.assign({}, df, { dfmRaw, dfvRaw, dfm, dfv, ped: { nx: { eMg, eVg, gMi, gVi, one, gMe, gVe, deSt: q.deSt, Slev: q.Slev, lever12: q.lever }, R1: q.R0, lever: lev, rigid: rig, rigidNL: rigNL, trials, Xext: q.Xext, sumX2: q.sumX2, Nb: q.Nst, pol, base: { dfmRaw: df.dfmRaw, dfvRaw: df.dfvRaw, dfm: df.dfm, dfv: df.dfv } } });
  }
  const fatOf = d => (d.ext ? Math.max(d.lever, d.rigid1 || 0) : d.m1);   // the engine's dfFatAuto (pbd-compute.js), before ÷ 1.2
  /* cases(c, sw): engine/pl.js channels(): the factors of case 2 for the run's computeAll (c: { inp, g, cp, dfm, dfv }) */
  function cases(c, sw) {
    const i2 = Object.assign({}, c.inp, { loads: Object.assign({}, c.inp.loads, { de: sw.de2, NL: sw.NL2 }) }, sw.lever2 ? { lever: sw.lever2 } : {}); delete i2.pl; delete i2.swEnv;
    const i2p = sw.ped && i2.lever ? Object.assign({}, i2, { lever: Object.assign({}, i2.lever, { pedLane: true }) }) : i2;   // LV-3: the shared lever rule with the pedestrian lane (m of N + 1)
    const d2u = W.distFactors(i2, c.g, c.cp), d2p = i2p === i2 ? d2u : W.distFactors(i2p, c.g, c.cp), d2 = sw.ped ? pedAdjust(d2p, i2p) : d2u;
    const pick = d => ({ dfm: d.dfm, dfv: d.dfv, dfmRaw: d.dfmRaw, dfvRaw: d.dfvRaw, skM: d.skM, skV: d.skV, ext: !!d.ext, isNext: !!d.isNext, fg: !!d.fg, lever: d.lever, rigid: d.rigid, rigidNL: d.rigidNL, rigid1: d.rigid1, eM: d.eM, eV: d.eV, m2: d.m2, v2: d.v2, ...(d.ped ? { ped: d.ped } : {}), ...(d.opt && d.opt.int ? { int: { dfm: d.opt.int.dfm, dfv: d.opt.int.dfv } } : {}), ...(d.lv ? { lv: { rule: d.lv.rule, tM: d.lv.tM, tV: d.lv.tV, ext: d.lv.ext } } : {}), ...(d.nl1 ? { nl1: true, m1: d.m1, v1: d.v1 } : {}) });   // NL1: case 2 of one lane
    const LO = W.PSBLldfOpt, tp = LO && LO.taperOn && LO.taperOn(c.inp);   // SHLL taper: the correction in case 2's own DF_V
    return { de2: sw.de2, NL2: sw.NL2, ped: !!sw.ped, ...(tp ? { cV2: LO.cVof(d2) } : {}), dfm1: c.dfm, dfv1: c.dfv, d2: pick(d2), dfm2: d2.dfm, dfv2: d2.dfv, rM: c.dfm > 0 ? d2.dfm / c.dfm : 1, rV: c.dfv > 0 ? d2.dfv / c.dfv : 1,
      fat1: fatOf(c.df), fat2u: fatOf(d2u), dfm2u: d2u.dfm, fatM: +c.inp.loads.fatM > 0 ? +c.inp.loads.fatM : 0 };
  }

  /* run(inp, inner): see the header */
  function run(inp, inner) {
    const q = inp && inp.ridotSW; if (!q) return inner(inp);
    const base = Object.assign({}, inp); delete base.ridotSW;
    if (q.na) { const R = inner(base); if (R && !R.error && Array.isArray(R.warns)) { R.warns.push(naText(q)); R.swNA = { na: q.na, text: naText(q) }; } return R; }
    const lever2 = base.lever ? Object.assign({}, base.lever, { rL: q.r2.L, rR: q.r2.R }) : null;   // LV-3: the lever rule on case 2's faces
    const env = Object.assign({}, base, { swEnv: { de2: q.ext ? q.de2 : +base.loads.de, NL2: q.NL2, ped: !!q.ped, ...(lever2 ? { lever2 } : {}) } });
    const R = inner(env); if (!R || R.error || !R.swCases) return R;
    const i1 = Object.assign({}, base); delete i1.pl;
    const R1 = inner(i1);
    const C = R.swCases;
    Object.assign(C, { cite: CITE, sides: q.sides.slice(), mH: q.mH, Wd: q.Wd, r1: q.r1, r2: q.r2, r0: q.r0, w: [q.w1, q.w2], NL: [q.NL1, q.NL2], two: [q.two1, q.two2], ext: q.ext, side: q.side,
      t: q.t, de: [q.de1, q.de2], deBase: q.deBase, NLin: q.NLin, wPL: [0, q.wPL], fence: q.fence.slice(), oh: q.oh });
    if (R1 && !R1.error) {
      ['rating', 'svcRating', 'shrRating', 'vehRatings'].forEach(k => { if (k in R1) R[k] = R1[k]; });
      Object.defineProperty(R, 'rate1', { value: R1, enumerable: false, configurable: true });
      C.rate = 1;
    }
    // fatigue and LL deflection: case 1 unless case 2 without the pedestrian lane has the larger factor (then its own run)
    const fat2 = !C.fatM && C.fat2u > C.fat1 + 1e-12, def2 = C.dfm2u > C.dfm1 + 1e-12;
    C.fatCase = fat2 ? 2 : 1; C.defCase = def2 ? 2 : 1;
    if (fat2 || def2) {
      const i2 = Object.assign({}, base, { loads: Object.assign({}, base.loads, { de: env.swEnv.de2, NL: q.NL2 }) }, lever2 ? { lever: lever2 } : {}); delete i2.pl;
      const R2 = inner(i2);
      if (R2 && !R2.error) {
        const swap = re => { R.checks = R.checks.map(ck => (re.test(ck.n) ? (R2.checks.find(z => z.n === ck.n) || ck) : ck)); };
        if (fat2) { R.fat = R2.fat; swap(/^Fatigue I/); }
        if (def2) { R.cam = Object.assign({}, R.cam, { dLL: R2.cam.dLL, ...(R2.cam.MLLd != null ? { MLLd: R2.cam.MLLd } : {}) }); swap(/^LL deflection$/); }
      }
    }
    return R;
  }
  /* rateView(R): the result the load rating takes (case 1, Q6) */
  const rateView = R => (R && R.rate1) || R;

  /* steps(add, inp, R, h): the Loads & LLDF tab's worked steps of the two cases (ids ld.sw.*) */
  function steps(add, inp, R, h) {
    const C = R && R.swCases; if (!C || !C.cite) return;
    const n = h.n, f2 = v => n(v, 2), f3 = v => n(v, 3), f4 = v => n(v, 4), sd = C.sides.map(s => SD[s]).join(' and '), pl = C.sides.length > 1 ? 's' : '';
    add({ id: 'sw.mount', label: `Mountable sidewalk${pl} (${sd}): no thicker than the mountable curb height`, sym: 't_{sw}', eq: 't_{sw} \\le h_{mount}', sub: `${C.sides.map(s => f2(C.t[s])).join(',\\ ')} \\le ${f2(C.mH)}`, value: C.mH, unit: 'in', d: 2, ref: CITE,
      note: `The mountable curb height is the engineer's setting (Settings, Live-load distribution; blank = 8 in): AASHTO LRFD does not define a mountable height (C13.7.1.1 and 13.11.2 limit sidewalk curbs to 8 in for railings). A sidewalk wider than its deck edge's traffic face and no thicker than h_mount is mountable: ${CITE} asks for two live-load cases, the more conservative governing.` });
    [1, 2].forEach(k => { const r = k === 1 ? C.r1 : C.r2;
      add({ id: `sw.w${k}`, label: `Case ${k}: roadway width for the design lanes (${k === 1 ? `the mountable ${sd} sidewalk${pl} part of the roadway${C.fence.length ? ', a railing or fence on it ignored' : ''}` : `curb to curb: the ${sd} sidewalk curb${pl} bound${pl ? '' : 's'} the roadway`})`,
        sym: `w_{${k}}`, eq: 'W_{deck} - r_{L} - r_{R}', sub: `${f2(C.Wd)} - ${f2(r.L)} - ${f2(r.R)}`, value: C.w[k - 1], unit: 'ft', d: 2, ref: `${CITE}; ${A10}Art. 3.6.1.1.1`,
        note: k === 1 ? `r_L, r_R: the traffic faces from the deck edges in case 1 (barrier or curb faces; a mountable sidewalk and its fence are travelled way${C.fence.length ? ': the engineer\'s decision of 2026-11-26 for the fence' : ''}).` : 'r_L, r_R: the traffic faces in case 2 (the curb face of the mountable sidewalk).' }, C.Wd - r.L - r.R);
      add({ id: `sw.NL${k}`, label: `Case ${k}: number of design lanes`, sym: `N_{L,${k}}`, eq: C.two[k - 1] ? '2' : `\\text{INT}(w_{${k}}/12)`, sub: C.two[k - 1] ? '' : `\\text{INT}(${f2(C.w[k - 1])}/12)`, value: C.NL[k - 1], unit: '', d: 0, ref: `${A10}Art. 3.6.1.1.1`,
        note: (C.two[k - 1] ? 'A roadway 20 to 24 ft wide: two design lanes. ' : '') + `N_L from this case's roadway (engineer 2026-12-01); the entered N_L (${isNum(C.NLin) ? C.NLin : '—'}) is used only outside the two-case check. N_L enters the rigid cross-section of an exterior girder only.` });
      if (C.ext) add({ id: `sw.de${k}`, label: `Case ${k}: d_e of this exterior girder (overhang − the ${SD[C.side]} traffic face)`, sym: `d_{e,${k}}`, eq: 'OH - r', sub: `${f3(C.oh)} - ${f3(r[C.side])}`, value: C.de[k - 1], unit: 'ft', d: 3, ref: `${A10}Art. 4.6.2.2.1`,
        note: k === 1 ? 'The distribution factor steps above (lever rule, e, rigid section) use d_e,1 and N_L,1: case 1 is the engine\'s own run.' : '' }, C.oh - r[C.side]);
      add({ id: `sw.PL${k}`, label: `Case ${k}: pedestrian load on this girder line`, sym: `w_{PL,${k}}`, value: C.wPL[k - 1], unit: 'klf', d: 4, ref: `${CITE}; ${A10}Art. 3.6.1.6`,
        note: k === 1 ? 'Ignored in case 1: vehicles can mount the sidewalk, so the pedestrian load does not act with them (3.6.1.6).' : 'The line\'s share of the sidewalk load (§ld.pl.w).' });
    });
    const d = C.d2;
    if (d.ped && d.ped.nx) {   // NX-1: a NEXT F exterior beam, per stem (engine/lldf-next.js): the exterior stem with the pedestrian lane + the interior stem
      const p = d.ped, x = p.nx, t = p.trials.find(z => z.n === p.rigidNL) || p.trials[0], ref2 = `${A10}Art. 3.6.1.1.2, C3.6.1.1.2; RIDOT BDM 3.4.1.1.2`;
      add({ id: 'sw.lev1', label: 'Case 2, NEXT F exterior stem: lever rule reaction, one lane (hinge at the first interior stem)', sym: 'R_{lever,st}', eq: '\\frac{g_{lever,st}}{1.2}', sub: `\\frac{${f4(x.lever12)}}{1.2}`, value: p.R1, unit: 'lanes/stem', d: 4, ref: `${A10}Art. 4.6.2.2.2d`,
        note: `The stem lever rule of NX-1 at d_e,st,2 = d_e,2 − c = ${f3(x.deSt)} ft, S_lev = ${f3(x.Slev)} ft (§ld.nx.lever for case 1).` }, x.lever12 / 1.2);
      add({ id: 'sw.lev', label: 'Case 2, NEXT F exterior stem: lever rule with the pedestrian load as a second loaded lane', sym: 'g_{lever,2}', eq: 'm_{2}\\,R_{lever,st}', sub: `1.00(${f4(p.R1)})`, value: p.lever, unit: 'lanes/stem', d: 4, ref: ref2,
        note: 'One vehicle lane and the pedestrian load: two loaded lanes, m = 1.00 (in place of 1.20). The pedestrian load itself is added as w_PL (no m).' }, p.R1);
      add({ id: 'sw.rig', label: `Case 2, NEXT F exterior stem: rigid section over the 2 N_b stems with the pedestrian load as one more loaded lane (governing: ${p.rigidNL} vehicle lane${p.rigidNL > 1 ? 's' : ''})`, sym: 'g_{rigid,2}', eq: 'm(n + 1)\\left(\\frac{n}{N_{st}} + \\frac{X_{ext}\\sum e}{\\sum x^{2}}\\right)', sub: `${n(t.m, 2)}\\left(\\frac{${t.n}}{${p.Nb}} + \\frac{${f3(p.Xext)}(${f3(t.sumE)})}{${f2(p.sumX2)}}\\right)`, value: p.rigid, unit: 'lanes/stem', d: 4, ref: `${A10}Eq. C4.6.2.2.2d-1; RIDOT BDM 3.4.1.1.2`,
        note: `Trials n = 1 to N_L,2 = ${C.NL[1]}: ${p.trials.map(z => `n = ${z.n}: m = ${n(z.m, 2)}, g = ${f4(z.r)}`).join('; ')}. e = X_ext + d_e,st,2 − 5 − 12 j ft (NX-1's stems).` }, t.m * (t.n / p.Nb + p.Xext * t.sumE / p.sumX2));
      add({ id: 'sw.gMe', label: 'Case 2, NEXT F exterior stem: moment factor', sym: 'g_{M,ext,2}', eq: '\\max(e_{M}g_{M2},\\ g_{lever,2},\\ g_{rigid,2})', sub: `\\max(${f4(x.eMg)}, ${f4(p.lever)}, ${f4(p.rigid)})`, value: x.gMe, unit: 'lanes/stem', d: 4, ref: `${A10}Table 4.6.2.2.2d-1`, note: `e_M g_M2: NX-1 (m built in), d_e,st limited to −1.0 ft (NX-O1).${x.one ? ' Case 2\'s roadway gives one vehicle lane (NL1-FG): e_M g_M2 and e_V g_V2 are not candidates (0), the rigid section is tried with one vehicle lane, and the interior stem takes its one-lane factors g_M1 / g_V1.' : ''}` }, Math.max(x.eMg, p.lever, p.rigid));
      add({ id: 'sw.gM2', label: 'Case 2: NEXT F exterior beam moment factor before skew (exterior stem + interior stem)', sym: 'g_{M,2}', eq: 'g_{M,ext,2} + g_{M,int,st}', sub: `${f4(x.gMe)} + ${f4(x.gMi)}`, value: d.dfmRaw, unit: 'lanes', d: 4, ref: `${A10}Table 4.6.2.2.1-1 type (k), per stem (NX-1)` }, x.gMe + x.gMi);
      add({ id: 'sw.gVe', label: 'Case 2, NEXT F exterior stem: shear factor', sym: 'g_{V,ext,2}', eq: '\\max(e_{V}g_{V2},\\ g_{lever,2},\\ g_{rigid,2})', sub: `\\max(${f4(x.eVg)}, ${f4(p.lever)}, ${f4(p.rigid)})`, value: x.gVe, unit: 'lanes/stem', d: 4, ref: `${A10}Table 4.6.2.2.3b-1` }, Math.max(x.eVg, p.lever, p.rigid));
      add({ id: 'sw.gV2', label: 'Case 2: NEXT F exterior beam shear factor before skew (exterior stem + interior stem)', sym: 'g_{V,2}', eq: 'g_{V,ext,2} + g_{V,int,st}', sub: `${f4(x.gVe)} + ${f4(x.gVi)}`, value: d.dfvRaw, unit: 'lanes', d: 4 }, x.gVe + x.gVi);
      add({ id: 'sw.dfm2', label: 'Case 2: moment distribution factor', sym: 'DF_{M,2}', eq: d.int && d.int.dfm > d.skM * d.dfmRaw + 1e-12 ? '\\max(r_{M}g_{M,2},\\ DF_{M,int})' : 'r_{M}\\,g_{M,2}', sub: d.int && d.int.dfm > d.skM * d.dfmRaw + 1e-12 ? `\\max(${f4(d.skM * d.dfmRaw)}, ${f4(d.int.dfm)})` : `${f4(d.skM)}(${f4(d.dfmRaw)})`, value: C.dfm2, unit: 'lanes', d: 4, ref: `${A10}Art. 4.6.2.2.2e` }, d.int ? Math.max(d.skM * d.dfmRaw, d.int.dfm) : d.skM * d.dfmRaw);
      add({ id: 'sw.dfv2', label: 'Case 2: shear distribution factor', sym: 'DF_{V,2}', eq: d.int && d.int.dfv > d.skV * d.dfvRaw + 1e-12 ? '\\max(c_{V}g_{V,2},\\ DF_{V,int})' : 'c_{V}\\,g_{V,2}', sub: d.int && d.int.dfv > d.skV * d.dfvRaw + 1e-12 ? `\\max(${f4(d.skV * d.dfvRaw)}, ${f4(d.int.dfv)})` : `${f4(d.skV)}(${f4(d.dfvRaw)})`, value: C.dfv2, unit: 'lanes', d: 4, ref: `${A10}Art. 4.6.2.2.3c` }, d.int ? Math.max(d.skV * d.dfvRaw, d.int.dfv) : d.skV * d.dfvRaw);
    } else if (d.ext && !d.isNext && !d.fg) {
      const tM = d.nl1 ? 0 : d.lv ? d.lv.tM : d.eM * d.m2, tV = d.nl1 ? 0 : d.lv ? d.lv.tV : d.eV * d.v2, tMs = d.nl1 ? '0' : d.lv ? 'g_{M,2+}' : 'e_{M}g_{M2}', tVs = d.nl1 ? '0' : d.lv ? 'g_{V,2+}' : 'e_{V}g_{V2}', rg = d.nl1 ? d.rigid1 : d.rigid;   // NL1: N_L,2 = 1: no two-or-more-lanes term, the rigid section of one lane   // LV-3: the lever rule's two-or-more-lanes term
      if (d.lv) add({ id: 'sw.lv2', label: `Case 2: two-or-more-lanes term by the lever rule (LV-3, ${d.lv.rule}) on case 2's faces${d.ped ? ', the pedestrian load a loaded lane for m (shared lever rule, m of N + 1)' : ''}`, sym: 'g_{M,2+}', value: tM, unit: '', d: 4, ref: `${A10}Tables 4.6.2.2.2d-1, 4.6.2.2.3b-1; RIDOT BDM 3.4.1.1.2`, note: `Moment ${f4(tM)}, shear ${f4(tV)}; worked as §ld.lv.* with r_L = ${f2(C.r2.L)} ft, r_R = ${f2(C.r2.R)} ft.` });
      add({ id: 'sw.eM2', label: 'Case 2: exterior moment factor from the interior two-lane equation (m built in, not changed)', sym: 'e_{M,2}\\,g_{M2}', eq: C.de[1] < -1 ? '\\left(0.77 + \\frac{d_{e,2,lim}}{9.1}\\right)g_{M2}' : '\\left(0.77 + \\frac{d_{e,2}}{9.1}\\right)g_{M2}', sub: `\\left(0.77 + \\frac{${f3(Math.max(C.de[1], -1))}}{9.1}\\right)(${f4(d.m2)})`, value: d.eM * d.m2, unit: '', d: 4, ref: `${A10}Table 4.6.2.2.2d-1; RIDOT BDM 3.4.1.1.2`, ...(C.de[1] < -1 ? { note: `d_e,2 = ${f3(C.de[1])} ft is below −1.0 ft: limited to −1.0 ft in e (Art. 4.6.2.2.2d, DE-1); the lever rule and the rigid section use the actual d_e,2.` } : {}) }, (0.77 + Math.max(C.de[1], -1) / 9.1) * d.m2);   // DE-1
      if (d.ped) {
        const p = d.ped, t = p.trials.find(z => z.n === p.rigidNL) || p.trials[0];
        add({ id: 'sw.lev1', label: 'Case 2: lever rule reaction, one lane (wheels 2 ft and 8 ft from the curb face)', sym: 'R_{lever}', eq: '\\frac{g_{lever}}{1.2}', sub: `\\frac{${f4(d.lever)}}{1.2}`, value: p.R1, unit: 'lanes', d: 4, ref: `${A10}Art. 4.6.2.2.2d`,
          note: `g_lever = 1.2 Σ 0.5 (S + x)/S with x = d_e,2 − 2 and d_e,2 − 8 ft (the engine's lever rule at d_e,2).` }, d.lever / 1.2);
        add({ id: 'sw.lev', label: 'Case 2: lever rule with the pedestrian load as a second loaded lane', sym: 'g_{lever,2}', eq: 'm_{2}\\,R_{lever}', sub: `1.00(${f4(p.R1)})`, value: p.lever, unit: '', d: 4, ref: `${CITE.replace('3.4.1.1.1', '3.4.1.1.2')}; ${A10}Art. 3.6.1.1.2, C3.6.1.1.2, Table 3.6.1.1.2-1`,
          note: 'One vehicle lane and the pedestrian load: two loaded lanes, m = 1.00 (in place of 1.20 for one lane). The pedestrian load itself is added as w_PL (no m: RIDOT 3.4.1.2 applies to HL-93 only).' }, p.R1);
        add({ id: 'sw.rig', label: `Case 2: rigid cross-section with the pedestrian load as one more loaded lane (governing: ${p.rigidNL} vehicle lane${p.rigidNL > 1 ? 's' : ''})`, sym: 'g_{rigid,2}', eq: 'm(n + 1)\\left(\\frac{n}{N_{b}} + \\frac{X_{ext}\\sum e}{\\sum x^{2}}\\right)', sub: `${n(t.m, 2)}\\left(\\frac{${t.n}}{${p.Nb}} + \\frac{${f3(p.Xext)}(${f3(t.sumE)})}{${f2(p.sumX2)}}\\right)`, value: p.rigid, unit: '', d: 4, ref: `${A10}Eq. C4.6.2.2.2d-1; RIDOT BDM 3.4.1.1.2`,
          note: `Trials n = 1 to N_L,2 = ${C.NL[1]}: ${p.trials.map(z => `n = ${z.n}: m = ${n(z.m, 2)}, g = ${f4(z.r)}`).join('; ')}. e = X_ext + d_e,2 − 5 − 12 j ft.` }, t.m * (t.n / p.Nb + p.Xext * t.sumE / p.sumX2));
        add({ id: 'sw.gM2', label: 'Case 2: exterior moment factor before skew', sym: 'g_{M,2}', eq: `\\max(${tMs},\\ g_{lever,2},\\ g_{rigid,2})`, sub: `\\max(${f4(tM)}, ${f4(p.lever)}, ${f4(p.rigid)})`, value: d.dfmRaw, unit: '', d: 4 }, Math.max(tM, p.lever, p.rigid));
        add({ id: 'sw.gV2', label: 'Case 2: exterior shear factor before skew', sym: 'g_{V,2}', eq: `\\max(${tVs},\\ g_{lever,2},\\ g_{rigid,2})`, sub: `\\max(${f4(tV)}, ${f4(p.lever)}, ${f4(p.rigid)})`, value: d.dfvRaw, unit: '', d: 4, ref: `${A10}Table 4.6.2.2.3b-1`,
          note: `e_V = 0.6 + d_e,2/10 = ${f4(d.eV)}.` }, Math.max(tV, p.lever, p.rigid));
      } else {
        add({ id: 'sw.gM2', label: 'Case 2: exterior moment factor before skew (no pedestrian load on this line: m as for vehicles)', sym: 'g_{M,2}', eq: `\\max(${tMs},\\ g_{lever},\\ g_{rigid})`, sub: `\\max(${f4(tM)}, ${f4(d.lever)}, ${f4(rg)})`, value: d.dfmRaw, unit: '', d: 4, ref: `${A10}Art. 4.6.2.2.2d`, ...(d.nl1 ? { note: 'N_L,2 = 1 (NL1): one vehicle lane, the two-or-more-lanes term not a candidate; g_rigid with one lane.' } : {}) }, Math.max(tM, d.lever, rg));
        add({ id: 'sw.gV2', label: 'Case 2: exterior shear factor before skew', sym: 'g_{V,2}', eq: `\\max(${tVs},\\ g_{lever},\\ g_{rigid})`, sub: `\\max(${f4(tV)}, ${f4(d.lever)}, ${f4(rg)})`, value: d.dfvRaw, unit: '', d: 4, ref: `${A10}Table 4.6.2.2.3b-1` }, Math.max(tV, d.lever, rg));
      }
      add({ id: 'sw.dfm2', label: 'Case 2: moment distribution factor', sym: 'DF_{M,2}', eq: d.int && d.int.dfm > d.skM * d.dfmRaw + 1e-12 ? '\\max(r_{M}g_{M,2},\\ DF_{M,int})' : 'r_{M}\\,g_{M,2}', sub: d.int && d.int.dfm > d.skM * d.dfmRaw + 1e-12 ? `\\max(${f4(d.skM * d.dfmRaw)}, ${f4(d.int.dfm)})` : `${f4(d.skM)}(${f4(d.dfmRaw)})`, value: C.dfm2, unit: 'lanes', d: 4, ref: `${A10}Art. 4.6.2.2.2e` }, d.int ? Math.max(d.skM * d.dfmRaw, d.int.dfm) : d.skM * d.dfmRaw);
      add({ id: 'sw.dfv2', label: 'Case 2: shear distribution factor', sym: 'DF_{V,2}', eq: d.int && d.int.dfv > d.skV * d.dfvRaw + 1e-12 ? '\\max(c_{V}g_{V,2},\\ DF_{V,int})' : 'c_{V}\\,g_{V,2}', sub: d.int && d.int.dfv > d.skV * d.dfvRaw + 1e-12 ? `\\max(${f4(d.skV * d.dfvRaw)}, ${f4(d.int.dfv)})` : `${f4(d.skV)}(${f4(d.dfvRaw)})`, value: C.dfv2, unit: 'lanes', d: 4, ref: `${A10}Art. 4.6.2.2.3c` }, d.int ? Math.max(d.skV * d.dfvRaw, d.int.dfv) : d.skV * d.dfvRaw);
    } else {
      add({ id: 'sw.dfm2', label: d.nl1 ? 'Case 2: moment distribution factor (one design lane: the one-lane equations, NL1)' : 'Case 2: moment distribution factor (the same equations: d_e and N_L do not enter this girder\'s factor)', sym: 'DF_{M,2}', value: C.dfm2, unit: 'lanes', d: 4, ref: `${A10}Art. 4.6.2.2; RIDOT BDM 3.4.1.1.2`,
        note: d.nl1 ? (d.fg || d.isNext ? `Case 2's roadway gives N_L = 1 (NL1-FG): the one-lane factors only, g_M = ${f4(d.dfmRaw)} × r_M; DF_M,1 = ${f4(C.dfm1)} (§ld.dfm).` : `Case 2's roadway gives N_L = 1 (NL1): the one-lane equations, g_M1 = ${f4(d.m1)} × r_M; DF_M,1 = ${f4(C.dfm1)} (§ld.dfm).`) : `DF_M,1 = ${f4(C.dfm1)} (§ld.dfm): the approximate equations (m built in), the same in both cases.` });
      add({ id: 'sw.dfv2', label: 'Case 2: shear distribution factor', sym: 'DF_{V,2}', value: C.dfv2, unit: 'lanes', d: 4, note: `DF_V,1 = ${f4(C.dfv1)} (§ld.dfv).` });
    }
    add({ id: 'sw.rM', label: 'Case 2 / case 1 moment factor ratio (scales the engine\'s HL-93 moments to case 2)', sym: 'r_{M}', eq: '\\frac{DF_{M,2}}{DF_{M,1}}', sub: `\\frac{${f4(C.dfm2)}}{${f4(C.dfm1)}}`, value: C.rM, unit: '', d: 4,
      note: 'The HL-93 effects per lane do not depend on the case; only the distribution factor does. Case 2\'s LL+IM = r × case 1\'s, at every station.' }, C.dfm2 / C.dfm1);
    add({ id: 'sw.rV', label: 'Case 2 / case 1 shear factor ratio', sym: 'r_{V}', eq: '\\frac{DF_{V,2}}{DF_{V,1}}', sub: `\\frac{${f4(C.dfv2)}}{${f4(C.dfv1)}}`, value: C.rV, unit: '', d: 4,
      ...(C.cV2 != null && R.skVx && !R.skVx.na && C.cV2 !== R.skVx.cV ? { note: `At the supports. With the shear skew correction tapered to mid-span (§ld.lo.cVx) each case tapers its own correction, c_V,1 = ${f4(R.skVx.cV)} and c_V,2 = ${f4(C.cV2)}, so the ratio changes along the span.` } : {}) }, C.dfv2 / C.dfv1);
    add({ id: 'sw.cmp', label: 'The case taken at each station and effect: the larger factored live load', sym: 'm\\,X_{LL+IM} + X_{PL}', eq: '\\max\\left(m\\,X_{1},\\ m\\,r\\,X_{1} + X_{PL}\\right)', sub: '', value: C.mL, unit: '', d: 2, ref: `${CITE}; RIDOT BDM 3.4.1.2`,
      note: `m = ${n(C.mL, 2)} (the RIDOT design load multiplier on HL-93 only). Strength I (1.75), Service I (1.00) and Service III (γ_LL) all take the same load factor on LL+IM and PL, so one comparison of m X_LL+IM + X_PL covers them (as the Steel Bridge app). Negative moments and shears: the more negative. A tie keeps case 1. The values at the governing points: Analysis tab (§an.sw.M).` });
    add({ id: 'sw.fat', label: 'Fatigue and LL deflection (no pedestrian load): the case with the larger factor', sym: 'DF_{fat}', eq: '\\max(DF_{fat,1},\\ DF_{fat,2})', sub: `\\max(${f4(C.fat1 / 1.2)}, ${f4(C.fat2u / 1.2)})`, value: (C.fatCase === 2 ? C.fat2u : C.fat1) / 1.2, unit: '', d: 4, ref: `${A10}Art. 3.6.1.4.3b, 2.5.2.6.2; RIDOT BDM 3.4.1.1.2, 3.4.1.2`,
      note: `Case 2 without the pedestrian lane (one fatigue truck): DF_M = ${f4(C.dfm2u)} against case 1's ${f4(C.dfm1)}. Taken: fatigue case ${C.fatCase}${C.fatM ? ' (the entered fatigue DF is used in both)' : ''}, LL deflection case ${C.defCase}.` }, Math.max(C.fat1, C.fat2u) / 1.2);
    add({ id: 'sw.rate', label: 'Load rating: case 1 at every station (no pedestrian load)', sym: 'DF_{M,rate}', value: C.dfm1, unit: 'lanes', d: 4, ref: 'MBE 4th Ed. Art. 6A.4.2; RIDOT BDM 3.4.1.1.1',
      note: 'Engineer\'s decision 2026-11-26 (#1730 Q6), as the Steel Bridge app: where case 2 governs the design, the rating takes case 1\'s factors (the lanes over the sidewalk), without the pedestrian load. Rating tab.' });
  }
  /* anSteps(add, inp, R, h): the Analysis tab's steps (ids an.sw.*): both cases at midspan (M+), at the support (V) and at the pier (M−) */
  function anSteps(add, inp, R, h) {
    const C = R && R.swCases, at = C && C.at; if (!C || !C.cite || !at) return;
    const n = h.n, L = R.L, m = C.mL;
    const one = (id, lab, kind, x, div, u, d) => { const q = at(kind, x); if (!q) return;
      add({ id, label: `${lab}: case ${q.case} taken`, sym: 'm X_{LL+IM} + X_{PL}', eq: '\\max(m\\,X_{1},\\ m\\,r\\,X_{1} + X_{PL})', sub: `\\max(${n(m, 2)}(${n(q.c1 / div, d)}),\\ ${n(m, 2)}(${n(q.r, 4)})(${n(q.c1 / div, d)}) + ${n(q.p / div, d)})`,
        value: (q.case === 2 ? q.f2 : q.f1) / div, unit: u, d, ref: CITE,
        note: `Case 1 (N_L = ${C.NL[0]}, no pedestrian load): X_1 = ${n(q.c1 / div, d)} ${u}, factored ${n(q.f1 / div, d)}. Case 2 (N_L = ${C.NL[1]}, r = DF_2/DF_1 = ${n(q.r, 4)}, X_PL = ${n(q.p / div, d)}): LL+IM ${n(q.r * q.c1 / div, d)}, factored ${n(q.f2 / div, d)}. The checks take case ${q.case}'s values: LL+IM+PL = ${n(q.v / div, d)} ${u}.` },
      kind === 'Mneg' || kind === 'Vneg' ? Math.min(q.f1, q.f2) / div : Math.max(q.f1, q.f2) / div); };
    one('sw.M', 'Midspan positive moment, the two cases of ' + CITE, 'Mpos', L / 2, 12, 'kip-ft', 1);
    one('sw.V', 'Support shear (x = 0), the two cases', 'Vx', 0, 1, 'kip', 2);
    // LLSH-PIER2 (2026-12-17): case 2's own moment factor at L_pier = ½(L_1 + L_2) (engine/pl.js envChannels: C.pierR2)
    (C.pierR2 || []).forEach(q => {
      add({ id: 'sw.pdf.' + q.side[0], label: `Case 2: moment distribution factor at the ${q.side} support with L = L_pier = ${n(q.Lavg, 2)} ft (case 2's lanes, faces and pedestrian lane, as §ld.sw.dfm2, with L_pier)`, sym: 'DF_{M,pier,2}', value: q.dfmP2, unit: 'lanes', d: 4,
        ref: `${A10}Table C4.6.2.2.1-1; ${CITE}`, note: 'Negative moment near an interior support: L = the average of the two adjacent spans, in each live-load case (as the Steel Bridge app, which computes both cases\' factors at the pier).' });
      add({ id: 'sw.prM.' + q.side[0], label: `Case 2 / case 1 moment factor ratio in the ${q.side} pier region (M_w < 0)`, sym: 'r_{M,pier}', eq: '\\frac{DF_{M,pier,2}}{DF_{M,pier,1}}', sub: `\\frac{${n(q.dfmP2, 4)}}{${n(q.dfmP1, 4)}}`, value: q.r, unit: '', d: 4, ref: CITE,
        note: `DF_M,pier,1: §ld.pier.${q.side[0]}.dfm. Elsewhere on the span case 2 takes r_M (§ld.sw.rM).` }, q.dfmP2 / q.dfmP1); });
    (C.pier || []).forEach((p, i) => add({ id: 'sw.pier' + i, label: `Pier negative moment (${p.side}, magnitude), the two cases: case ${p.case} taken`, sym: 'm M_{LL,n} + M_{PL,n}', eq: p.rPier ? '\\max(m\\,M_{1},\\ m\\,r_{M,pier}M_{1} + M_{PL})' : '\\max(m\\,M_{1},\\ m\\,r_{M}M_{1} + M_{PL})', sub: `\\max(${n(m, 2)}(${n(p.c1, 1)}),\\ ${n(m, 2)}(${n(p.r != null ? p.r : C.rM, 4)})(${n(p.c1, 1)}) + ${n(p.pl, 1)})`,
      value: p.case === 2 ? p.f2 : p.f1, unit: 'kip-ft', d: 1, ref: CITE, note: `The engine's pier M_LL,n is the magnitude of the negative moment (Analysis tab, §an.pier.MLL). The checks take ${n(p.v, 1)} kip-ft (case ${p.case}${p.case === 2 ? ', with its pedestrian part' : ', no pedestrian load'}).` }, Math.max(p.f1, p.f2)));
  }
  W.PSBRidotSW = { CITE, MPF, lanes, geometry, forInputs, apply, revert, naText, lines, rigidPed, pedAdjust, fatOf, cases, run, rateView, steps, anSteps };
})();
