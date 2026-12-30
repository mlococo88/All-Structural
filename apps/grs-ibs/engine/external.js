/* apps/grs-ibs/engine/external.js — Step 6 of FHWA-HRT-17-080 (§4.3.6): direct sliding at the base of the GRS and of the RSF, bearing of
   the foundation soil; for information, the conventional eccentricity check of AASHTO LRFD 10th Ed. Art. 11.10.5.5, which the guide does
   not require; the global stability safety factor entered; and the bridge and its strips sliding on the beds (window.GRSExternal). No DOM. Units: kip, ft per foot of abutment.

   Moments are about the middle of the RSF base, positive toward the heel. The facing stands on the toe side of the middle, so its moment
   is negative here: Eq. 29 of the guide (and both its examples) adds it as a resisting moment, which has the wrong sign. The sign used
   here gives a larger eccentricity and bearing pressure (conservative). tests/engine/grsibs-guide.test.mjs shows both. */
(function () {
  'use strict';
  const S = () => window.SharedSteps, n = (x, d) => S().n(x, d);
  const PHI = { slide: 1.0, bear: 0.65, global: 0.65, strip: 0.80 };

  function external(P, R) {
    const LD = window.GRSLoads, LF = LD.LF, FH = LD.FH, A10 = LD.A10, D2R = LD.D2R, g = R.g, so = R.a.soil, gb = so.gb / 1000, w = S().work('ex');
    const Kab = w.add({ id: 'Kab', label: 'Active earth pressure coefficient, retained soil', sym: 'K_{ab}', eq: '\\frac{1 - \\text{sin}\\,\\phi_{b}}{1 + \\text{sin}\\,\\phi_{b}}', sub: `\\frac{1 - \\text{sin}\\,${n(so.phib, 1)}^{\\circ}}{1 + \\text{sin}\\,${n(so.phib, 1)}^{\\circ}}`, value: R.Kab, unit: '', d: 3, ref: `${FH} Eq. 1`, note: 'Cohesion of the retained soil is neglected.' });
    const thrust = (H, id, t, e) => {
      const Fb = w.add({ id: 'Fb' + id, label: 'Thrust of the retained soil ' + t, sym: `F_{b${e}}`, eq: `\\frac{1}{2}\\gamma_{b}K_{ab}${id ? '(H + D_{RSF})' : 'H'}^{2}`, sub: `\\frac{1}{2}(${n(gb, 3)})(${n(Kab, 3)})(${n(H, 3)})^{2}`, value: 0.5 * gb * Kab * H * H, unit: 'kip/ft', d: 3, ref: `${FH} Eq. ${id ? 17 : 9}` });
      const Fr = w.add({ id: 'Fr' + id, label: 'Thrust of the road base ' + t, sym: `F_{rb${e}}`, eq: `q_{rb}K_{ab}${id ? '(H + D_{RSF})' : 'H'}`, sub: `${n(R.qrb, 3)}(${n(Kab, 3)})(${n(H, 3)})`, value: R.qrb * Kab * H, unit: 'kip/ft', d: 3, ref: `${FH} Eq. ${id ? 18 : 10}` });
      const Ft = w.add({ id: 'Ft' + id, label: 'Thrust of the traffic surcharge ' + t, sym: `F_{t${e}}`, eq: `q_{t}K_{ab}${id ? '(H + D_{RSF})' : 'H'}`, sub: `${n(R.qt, 3)}(${n(Kab, 3)})(${n(H, 3)})`, value: R.qt * Kab * H, unit: 'kip/ft', d: 3, ref: `${FH} Eq. ${id ? 19 : 11}` });
      const F = w.add({ id: 'FR' + id, label: 'Factored driving force ' + t, sym: `F_{R${e}}`, eq: `\\gamma_{EH}(F_{b${e}} + F_{rb${e}}) + \\gamma_{LS}F_{t${e}}`, sub: `${n(LF.EHx, 2)}(${n(Fb, 3)} + ${n(Fr, 3)}) + ${n(LF.LS, 2)}(${n(Ft, 3)})`, value: LF.EHx * (Fb + Fr) + LF.LS * Ft, unit: 'kip/ft', d: 3, ref: `${FH} Eq. ${id ? 20 : 12}` });
      return { Fb, Fr, Ft, F };
    };
    /* sliding at the base of the GRS */
    const t1 = thrust(g.H, '', 'on the GRS', ''), VDC = R.QDC / R.st.Ls, VDW = R.QDW / R.st.Ls, VLL = R.QLL / R.st.Ls;
    const WT = w.add({ id: 'WT', label: 'Factored resisting weight, minimum load factors; live loads are not counted', sym: 'W_{T,R}', eq: '\\gamma_{EV}W + \\gamma_{DC}(\\frac{Q_{DC}}{L_{s}} + W_{face}) + \\gamma_{DW}\\frac{Q_{DW}}{L_{s}} + \\gamma_{EV}q_{rb}b_{rb,t}', sub: `${n(LF.EVn, 2)}(${n(R.W, 2)}) + ${n(LF.DCn, 2)}(${n(VDC, 2)} + ${n(R.Wf, 2)}) + ${n(LF.DWn, 2)}(${n(VDW, 2)}) + ${n(LF.EVn, 2)}(${n(R.qrb, 3)})(${n(g.brb, 2)})`, value: LF.EVn * R.W + LF.DCn * (VDC + R.Wf) + LF.DWn * VDW + LF.EVn * R.qrb * g.brb, unit: 'kip/ft', d: 2, ref: `${FH} Eq. 14; ${A10} Table 3.4.1-2`, note: 'The road base\'s vertical load takes γ_EV min = 1.00, as in the guide\'s examples (its Eq. 14 prints γ_EH).' });
    const muA = 2 / 3 * Math.tan(so.phir * D2R), mu = w.add({ id: 'mu', label: so.muMode === 'manual' ? 'Friction factor, reinforced fill on the geosynthetic (entered, from an interface shear test)' : 'Friction factor, reinforced fill on the geosynthetic', sym: '\\mu', eq: so.muMode === 'manual' ? '' : '\\frac{2}{3}\\tan\\,\\phi_{r}', sub: so.muMode === 'manual' ? '' : `\\frac{2}{3}\\tan\\,${n(so.phir, 1)}^{\\circ}`, value: so.muMode === 'manual' ? so.mu : muA, unit: '', d: 3, ref: `${FH} §4.3.6.1.1` });
    const RR = w.add({ id: 'RR', label: 'Factored sliding resistance at the base of the GRS', sym: 'R_{R}', eq: '\\Phi_{\\tau}W_{T,R}\\mu', sub: `${n(PHI.slide, 2)}(${n(WT, 2)})(${n(mu, 3)})`, value: PHI.slide * WT * mu, unit: 'kip/ft', d: 2, ref: `${FH} Eq. 13; ${A10} Table 11.5.7-1` });
    const s1 = w.add({ id: 's1', label: 'Sliding at the base of the GRS', sym: 'F_{R}/R_{R}', eq: '\\le 1.0', sub: '', value: t1.F / RR, unit: '', d: 2, ok: t1.F <= RR, ratio: true, ref: `${FH} Eq. 16` });
    /* sliding at the base of the RSF */
    const Hr = g.H + g.D, t2 = thrust(Hr, 'r', 'on the GRS and the RSF', ',RSF');
    const WTr = w.add({ id: 'WTr', label: 'Factored resisting weight with the RSF', sym: 'W_{T,R,RSF}', eq: 'W_{T,R} + \\gamma_{EV}W_{RSF}', sub: `${n(WT, 2)} + ${n(LF.EVn, 2)}(${n(R.Wr, 2)})`, value: WT + LF.EVn * R.Wr, unit: 'kip/ft', d: 2, ref: `${FH} Eq. 22` });
    const muf = Math.tan(so.phif * D2R), muRA = Math.min(muA, muf), man = so.muRMode === 'manual';
    const muR = w.add({ id: 'muR', label: man ? 'Friction factor at the base of the RSF (entered)' : 'Friction factor at the base of the RSF: the weaker of the two sides', sym: '\\mu_{RSF}', eq: man ? '' : '\\min(\\frac{2}{3}\\tan\\,\\phi_{r}, \\tan\\,\\phi\'_{f})', sub: man ? '' : `\\min(${n(muA, 3)}, ${n(muf, 3)})`, value: man ? so.muR : muRA, unit: '', d: 3, ref: `${FH} §4.3.6.1.2`, note: man ? '' : 'Cohesion of the foundation soil is neglected in sliding (conservative).' });
    const RRr = w.add({ id: 'RRr', label: 'Factored sliding resistance at the base of the RSF', sym: 'R_{R,RSF}', eq: '\\Phi_{\\tau}W_{T,R,RSF}\\mu_{RSF}', sub: `${n(PHI.slide, 2)}(${n(WTr, 2)})(${n(muR, 3)})`, value: PHI.slide * WTr * muR, unit: 'kip/ft', d: 2, ref: `${FH} Eq. 21` });
    const s2 = w.add({ id: 's2', label: 'Sliding at the base of the RSF', sym: 'F_{R,RSF}/R_{R,RSF}', eq: '\\le 1.0', sub: '', value: t2.F / RRr, unit: '', d: 2, ok: t2.F <= RRr, ratio: true, ref: `${FH} Eq. 24`, note: 'Passive resistance in front of the RSF is not counted.' });

    /* bearing: the parts, their factored loads and arms (from the middle of the RSF base, + toward the heel) */
    const h = g.Br / 2, xs = g.x + g.bb + g.ab, arm = { dc: xs + (R.QDC ? (P.loads.DC * R.st.xg + R.st.WD * R.st.xD) / R.QDC : P.dia.b / 2) - h, dw: xs + R.st.xg - h, W: h - g.B / 2, rb: h - g.brb / 2, face: h - (g.B + g.bb / 2), r: 0 };
    const combo = (id, F, nm) => {
      const p = [
        { k: 'W', t: 'Reinforced soil W', g: F.EV, V: R.W, x: arm.W }, { k: 'Wr', t: 'RSF', g: F.EV, V: R.Wr, x: arm.r }, { k: 'Wf', t: 'Facing', g: F.DC, V: R.Wf, x: arm.face },
        { k: 'rb', t: 'Road base', g: F.EV, V: R.qrb * g.brb, x: arm.rb }, { k: 'DC', t: 'Bridge DC and the concrete strip', g: F.DC, V: VDC, x: arm.dc }, { k: 'DW', t: 'Bridge DW', g: F.DW, V: VDW, x: arm.dw },
        { k: 'LL', t: 'Bridge live load', g: F.LL, V: VLL, x: arm.dw }, { k: 'LS', t: 'Traffic on the reinforced soil', g: F.LL, V: R.qt * g.brb, x: arm.rb }];
      p.forEach(q => { q.Vf = q.g * q.V; q.M = q.Vf * q.x; });
      const V = p.reduce((s, q) => s + q.Vf, 0), MR = p.reduce((s, q) => s + q.M, 0), MD = LF.EHx * t2.Fb * Hr / 3 + LF.LS * t2.Ft * Hr / 2 + LF.EHx * t2.Fr * Hr / 2;
      const e0 = (MD - MR) / V, e = Math.max(0, e0), be = g.Br - 2 * e;
      return { id, nm, parts: p, V, MR, MD, e0, e, be, sig: be > 0 ? V / be : Infinity };
    };
    const mx = combo('max', { EV: LF.EVx, DC: LF.DCx, DW: LF.DWx, LL: LF.LL }, 'Strength I, maximum vertical loads'), mn = combo('min', { EV: LF.EVn, DC: LF.DCn, DW: LF.DWn, LL: 0 }, 'Strength I, minimum vertical loads, no live load on the bridge');
    const V = w.add({ id: 'V', label: 'Factored vertical load on the foundation soil (table of parts below)', sym: '\\Sigma V_{R}', eq: '\\Sigma\\gamma_{i}V_{i}', sub: mx.parts.map(q => `${n(q.g, 2)}(${n(q.V, 2)})`).join(' + '), value: mx.V, unit: 'kip/ft', d: 2, ref: `${FH} Eq. 26` });
    w.add({ id: 'MD', label: 'Factored overturning moment about the middle of the RSF base', sym: '\\Sigma M_{D,R}', eq: '\\gamma_{EH}F_{b,RSF}\\frac{H + D_{RSF}}{3} + (\\gamma_{LS}F_{t,RSF} + \\gamma_{EH}F_{rb,RSF})\\frac{H + D_{RSF}}{2}', sub: `${n(LF.EHx, 2)}(${n(t2.Fb, 3)})\\frac{${n(Hr, 3)}}{3} + (${n(LF.LS, 2)}(${n(t2.Ft, 3)}) + ${n(LF.EHx, 2)}(${n(t2.Fr, 3)}))\\frac{${n(Hr, 3)}}{2}`, value: mx.MD, unit: 'kip-ft/ft', d: 1, ref: `${FH} Eq. 28` });
    w.add({ id: 'MR', label: 'Factored resisting moment about the middle of the RSF base', sym: '\\Sigma M_{R,R}', eq: '\\Sigma\\gamma_{i}V_{i}x_{i}', sub: mx.parts.filter(q => q.x && q.Vf).map(q => `${n(q.Vf, 2)}(${n(q.x, 2)})`).join(' + '), value: mx.MR, unit: 'kip-ft/ft', d: 1, ref: `${FH} Eq. 29`, note: 'The facing is on the toe side of the middle, so its moment is negative. The guide\'s Eq. 29 and its examples add it as resisting; the sign here is the conservative one.' + (g.set ? ' The batter\'s setback is not counted in the bridge\'s arm (conservative, as in the guide\'s Example 2).' : '') });
    w.add({ id: 'e', label: 'Eccentricity toward the toe (zero when negative)', sym: 'e_{B,R}', eq: '\\frac{\\Sigma M_{D,R} - \\Sigma M_{R,R}}{\\Sigma V_{R}} \\ge 0', sub: `\\frac{${n(mx.MD, 1)} - ${n(mx.MR, 1)}}{${n(V, 2)}}`, value: mx.e, unit: 'ft', d: 3, ref: `${FH} Eq. 27` });
    // for the note only: the pressure with the guide's sign of the facing's moment (Eq. 29)
    const eG = Math.max(0, (mx.MD - mx.MR + 2 * mx.parts.find(q => q.k === 'Wf').M) / V), sigG = V / (g.Br - 2 * eG);
    const sig = w.add({ id: 'sig', label: 'Factored bearing pressure, uniform on the effective width', sym: '\\sigma_{v,base,R}', eq: '\\frac{\\Sigma V_{R}}{B_{RSF} - 2e_{B,R}}', sub: `\\frac{${n(V, 2)}}{${n(g.Br, 2)} - 2(${n(mx.e, 3)})}`, value: mx.sig, unit: 'ksf', d: 2, ref: `${FH} Eq. 25; ${A10} Art. 11.10.5.4`, note: `With the guide's sign for the facing's moment (Eq. 29) it would be e = ${n(eG, 3)} ft and ${n(sigG, 2)} ksf. The larger pressure is used.` });
    const tp = Math.tan(so.phif * D2R), Nq = Math.exp(Math.PI * tp) * Math.pow(Math.tan((45 + so.phif / 2) * D2R), 2), Nc = so.phif > 0 ? (Nq - 1) / tp : Math.PI + 2, Ng = 2 * (Nq + 1) * tp;
    w.add({ id: 'Nq', label: 'Bearing capacity factor', sym: 'N_{q}', eq: 'e^{\\pi\\tan\\,\\phi\'_{f}}\\tan^{2}(45^{\\circ} + \\phi\'_{f}/2)', sub: '', value: Nq, unit: '', d: 1, ref: `${FH} Table 9; ${A10} Table 10.6.3.1.2a-1` });
    w.add({ id: 'Nc', label: 'Bearing capacity factor', sym: 'N_{c}', eq: so.phif > 0 ? '(N_{q} - 1)/\\tan\\,\\phi\'_{f}' : '\\pi + 2', sub: '', value: Nc, unit: '', d: 1, ref: `${FH} Table 9` });
    w.add({ id: 'Ng', label: 'Bearing capacity factor', sym: 'N_{\\gamma}', eq: '2(N_{q} + 1)\\tan\\,\\phi\'_{f}', sub: '', value: Ng, unit: '', d: 1, ref: `${FH} Table 9` });
    const gf = so.gf / 1000, cf = so.cf / 1000, qRof = be => PHI.bear * (cf * Nc + 0.5 * Math.max(0, be) * gf * Ng + gf * R.a.Df * Nq);
    const qR = w.add({ id: 'qR', label: 'Factored bearing resistance of the foundation soil', sym: 'q_{R}', eq: '\\Phi_{bc}(c\'_{f}N_{c} + \\frac{1}{2}B\'\\gamma\'_{f}N_{\\gamma} + \\gamma\'_{f}D_{f}N_{q})', sub: `${n(PHI.bear, 2)}(${n(cf, 3)}(${n(Nc, 1)}) + \\frac{1}{2}(${n(mx.be, 2)})(${n(gf, 4)})(${n(Ng, 1)}) + ${n(gf, 4)}(${n(R.a.Df, 2)})(${n(Nq, 1)}))`, value: qRof(mx.be), unit: 'ksf', d: 2, ref: `${FH} Eq. 30; ${A10} Table 11.5.7-1`, note: 'As in the guide, no shape or load inclination factors are applied; ground water enters through the effective unit weight.' });
    const s3 = w.add({ id: 's3', label: 'Bearing of the foundation soil', sym: '\\sigma_{v,base,R}/q_{R}', eq: '\\le 1.0', sub: '', value: sig / qR, unit: '', d: 2, ok: sig <= qR && mx.be > 0, ratio: true, ref: `${FH} Eq. 31` });

    /* for information: the eccentricity limit of conventional walls (no pass / fail in this tool) */
    const w3 = S().work('ec'), lim = g.Br / 3;
    w3.add({ id: 'e', label: 'Eccentricity, minimum vertical loads and no live load on the bridge', sym: 'e', eq: '\\frac{\\Sigma M_{D} - \\Sigma M_{R}}{\\Sigma V}', sub: `\\frac{${n(mn.MD, 1)} - ${n(mn.MR, 1)}}{${n(mn.V, 2)}}`, value: mn.e0, unit: 'ft', d: 2, ref: `${A10} Art. 11.10.5.5` });
    w3.add({ id: 'lim', label: 'Limit for a wall on soil: the resultant in the middle two-thirds of the base', sym: 'B_{RSF}/3', eq: '', sub: `${n(g.Br, 2)}/3`, value: lim, unit: 'ft', d: 2, ref: `${A10} Art. 11.6.3.3`, note: 'Information only. FHWA-HRT-17-080 §4.1.1 does not require an eccentricity check for a GRS abutment: the bridge braces the top of the abutments and the integrated approach sits over the heel. Before the bridge is set there is no such brace: that stage is on the Before the beams tab.' });

    /* the strip on the bed in an earthquake (single-span bridge) */
    const w4 = S().work('eq'), As = P.site.As || 0; let sE = null;
    if (As > 0) {
      const DLp = R.QDC + R.QDW, F = w4.add({ id: 'F', label: 'Connection force between the superstructure and the bed: A_s × the tributary permanent load', sym: 'F_{EQ}', eq: 'A_{s}(Q_{DC} + Q_{DW})', sub: `${n(As, 3)}(${n(DLp, 1)})`, value: As * DLp, unit: 'kip', d: 1, ref: `${A10} Art. 3.10.9.1`, note: 'The full permanent load is used. The guide (§5.2.1) allows half of it, because the ends are embedded in the integrated approach.' });
      const Rf = w4.add({ id: 'R', label: 'Friction of the strip on the bed', sym: '\\Phi\\mu(Q_{DC} + Q_{DW})', eq: '', sub: `1.0(${n(mu, 3)})(${n(DLp, 1)})`, value: mu * DLp, unit: 'kip', d: 1, ref: `${A10} Art. 11.5.8` });
      sE = w4.add({ id: 's', label: 'Sliding of the strip on the bed, Extreme Event I', sym: 'F_{EQ}/R', eq: '\\le 1.0', sub: '', value: F / Rf, unit: '', d: 2, ok: F <= Rf, ratio: true, note: 'Earthquake earth pressures are not applied: AASHTO LRFD C3.10.9.1 exempts the abutments of single-span bridges, and the guide (§5.2.1) requires no internal seismic design.' });
    }
    return { t1, t2, WT, mu, RR, s1, WTr, muR, RRr, s2, max: mx, min: mn, V, sig, qR, qRof, s3, Nq, Nc, Ng, lim, eOK: mn.e0 <= lim, sE, fs: R.a.global.fs, Hr, steps: w.steps, stepsEcc: w3.steps, stepsEq: w4.steps };
  }
  /* bridgeSlide(P, R1, X1, R2, X2): the bridge and its two strips sliding on the beds as one body at Strength I (the girders are cast into
     both end diaphragms): braking and the push of one approach, against the least push of the other and the friction at both ends.
     Both directions are worked; the steps are those of the worse one. */
  function bridgeSlide(P, R1, X1, R2, X2) {
    const LD = window.GRSLoads, LF = LD.LF, A10 = LD.A10, EHn = 0.90, w = S().work('br'), L = P.bridge.span, NB = P.loads.brLanes > 0 ? Math.round(P.loads.brLanes) : R1.ll.NL;
    const b1 = Math.max(0.25 * 72, 0.25 * 50, 0.05 * (72 + 0.64 * L), 0.05 * (50 + 0.64 * L)); let mb = { N: 1, v: 0 }; for (let k = 1; k <= NB; k++) { const v = k * LD.MPF(k); if (v > mb.v + 1e-9) mb = { N: k, v }; }
    const BR = mb.v * b1, end = (R, X) => { const g = R.a.soil.grb / 1000, V = LF.DCn * R.QDC + LF.DWn * R.QDW; return { R, g, V, mu: X.mu, Rn: X.mu * V, E: 0.5 * g * R.Kab * R.Hrb * R.Hrb * R.st.Ls, S: R.qt * R.Kab * R.Hrb * R.st.Ls }; }, e = [end(R1, X1), end(R2, X2)];
    const Hu = (a, b) => LF.LL * BR + LF.EHx * a.E + LF.LS * a.S - EHn * b.E, i = Hu(e[1], e[0]) > Hu(e[0], e[1]) + 1e-9 ? 1 : 0, a = e[i], b = e[1 - i], tE = q => `\\frac{1}{2}(${n(q.g, 3)})(${n(q.R.Kab, 3)})(${n(q.R.Hrb, 3)})^{2}(${n(q.R.st.Ls, 2)})`;
    w.add({ id: 'B1', label: 'Braking force of one lane: a quarter of the truck or tandem axles, or 5 % of the truck or tandem with the lane load', sym: 'BR_{1}', eq: '\\max(0.25(72), 0.25(50), 0.05(72 + 0.64L), 0.05(50 + 0.64L))', sub: `\\max(18.0, 12.5, ${n(0.05 * (72 + 0.64 * L), 1)}, ${n(0.05 * (50 + 0.64 * L), 1)})`, value: b1, unit: 'kip', d: 1, ref: `${A10} Art. 3.6.4` });
    w.add({ id: 'B', label: `Braking force, the largest of 1 to ${NB} lane${NB > 1 ? 's' : ''} with the multiple presence factor`, sym: 'BR', eq: 'mN\\,BR_{1}', sub: `${n(LD.MPF(mb.N), 2)}(${mb.N})(${n(b1, 1)})`, value: BR, unit: 'kip', d: 1, ref: `${A10} Arts. 3.6.4, 3.6.1.1.2`, note: P.loads.brLanes > 0 ? 'Lanes braking together as entered.' : 'All design lanes brake in one direction (conservative for a two-way road).' });
    w.add({ id: 'E', label: `Push of the approach fill on the strip of Abutment ${i + 1}`, sym: 'E_{H}', eq: '\\frac{1}{2}\\gamma_{rb}K_{ab}H_{rb}^{2}L_{s}', sub: tE(a), value: a.E, unit: 'kip', d: 1, ref: `${A10} Art. 3.11.5.3`, note: 'Taken as loose soil with the retained soil\'s K_ab. The wrapped layers of the approach push less.' });
    w.add({ id: 'S', label: `Push of the traffic on the approach, Abutment ${i + 1}`, sym: 'E_{S}', eq: 'q_{t}K_{ab}H_{rb}L_{s}', sub: `${n(a.R.qt, 3)}(${n(a.R.Kab, 3)})(${n(a.R.Hrb, 3)})(${n(a.R.st.Ls, 2)})`, value: a.S, unit: 'kip', d: 1, ref: `${A10} Art. 3.11.6.4` });
    w.add({ id: 'E2', label: `Push of the approach fill at Abutment ${2 - i}, which holds the bridge back`, sym: 'E_{H,2}', eq: '\\frac{1}{2}\\gamma_{rb}K_{ab}H_{rb}^{2}L_{s}', sub: tE(b), value: b.E, unit: 'kip', d: 1, ref: `${A10} Art. 3.11.5.3`, note: 'Active pressure only. The larger passive resistance is not counted (conservative).' });
    const H = w.add({ id: 'H', label: 'Factored force along the beds, Strength I', sym: 'H_{u}', eq: '\\gamma_{LL}BR + \\gamma_{EH}E_{H} + \\gamma_{LS}E_{S} - \\gamma_{EH,min}E_{H,2}', sub: `${n(LF.LL, 2)}(${n(BR, 1)}) + ${n(LF.EHx, 2)}(${n(a.E, 1)}) + ${n(LF.LS, 2)}(${n(a.S, 1)}) - ${n(EHn, 2)}(${n(b.E, 1)})`, value: Hu(a, b), unit: 'kip', d: 1, ref: `${A10} Tables 3.4.1-1, 3.4.1-2`, note: P.bridge.skew ? 'The braking and the earth pressure are added directly although they do not point the same way on a skewed bridge (conservative).' : '' });
    const vm = q => `(${n(LF.DCn, 2)}(${n(q.R.QDC, 1)}) + ${n(LF.DWn, 2)}(${n(q.R.QDW, 1)}))`;
    w.add({ id: 'V', label: 'Least factored permanent load on the two beds', sym: 'V_{min}', eq: '\\Sigma(\\gamma_{DC}Q_{DC} + \\gamma_{DW}Q_{DW})', sub: `${vm(e[0])} + ${vm(e[1])}`, value: e[0].V + e[1].V, unit: 'kip', d: 1, ref: `${A10} Table 3.4.1-2`, note: 'Live load is not counted.' });
    const RR = w.add({ id: 'R', label: 'Factored friction of the two strips on their beds', sym: 'R_{R}', eq: '\\Phi_{\\tau}\\Sigma\\mu V', sub: `${n(PHI.strip, 2)}(${n(e[0].mu, 3)}(${n(e[0].V, 1)}) + ${n(e[1].mu, 3)}(${n(e[1].V, 1)}))`, value: PHI.strip * (e[0].Rn + e[1].Rn), unit: 'kip', d: 1, ref: `${A10} Art. 10.6.3.4, Table 10.5.5.2.2-1`, note: 'The friction factor of the base of the GRS is used: each strip is cast on the top geosynthetic wrap.' });
    const s = w.add({ id: 's', label: 'Sliding of the bridge and its strips on the beds, Strength I', sym: 'H_{u}/R_{R}', eq: '\\le 1.0', sub: '', value: RR > 0 ? H / RR : 1e9, unit: '', d: 2, ok: H <= RR, ratio: true, ref: `${A10} Arts. 11.10.11, 11.6.3.6` });
    return { BR, H, RR, s, ok: H <= RR, steps: w.steps };
  }
  window.GRSExternal = { external, bridgeSlide, PHI };
})();
