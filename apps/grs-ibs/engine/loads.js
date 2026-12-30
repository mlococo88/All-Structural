/* apps/grs-ibs/engine/loads.js — Step 5 of FHWA-HRT-17-080: the loads on the bed and on the abutment (window.GRSLoads). No DOM.
   Live load (HL-93 on the simple span), the concrete end diaphragm and its footing (one continuous strip), the service and factored
   bed pressures, the road base and traffic surcharges and the weights of the GRS, the RSF and the facing.
   Units: kip, ft, ksf, kcf unless a name says otherwise. Each function returns its values and its worked steps (shared/steps.js). */
(function () {
  'use strict';
  const S = () => window.SharedSteps, n = (x, d) => S().n(x, d);
  const FH = 'FHWA-HRT-17-080', A10 = 'AASHTO LRFD 10th Ed.';
  const D2R = Math.PI / 180;
  /* load factors: Strength I, AASHTO LRFD 10th Ed. Tables 3.4.1-1 and 3.4.1-2 (the guide's Tables 6 and 7) */
  const LF = { DCx: 1.25, DCn: 0.90, DWx: 1.50, DWn: 0.65, EHx: 1.50, EVx: 1.35, EVn: 1.00, LL: 1.75, LS: 1.75 };
  const MPF = N => (N <= 1 ? 1.2 : N === 2 ? 1.0 : N === 3 ? 0.85 : 0.65);   // Table 3.6.1.1.2-1
  const Ka = phi => (1 - Math.sin(phi * D2R)) / (1 + Math.sin(phi * D2R)), Kp = phi => (1 + Math.sin(phi * D2R)) / (1 - Math.sin(phi * D2R));

  /* number of design lanes (Art. 3.6.1.1.1): 12 ft lanes; a roadway from 20 to 24 ft has two lanes */
  function lanesOf(road) { return road >= 20 && road < 24 ? 2 : Math.max(1, Math.floor(road / 12 + 1e-9)); }

  /* hl93(P): the largest HL-93 reaction at one abutment, all lanes, with IM on the truck / tandem */
  function hl93(P) {
    const w = S().work('ll'), b = P.bridge, L = b.span, IM = P.loads.IM / 100;
    const pos = v => Math.max(0, v);
    const Rt = 32 + 32 * pos(L - 14) / L + 8 * pos(L - 28) / L, Rm = 25 + 25 * pos(L - 4) / L, Rl = 0.64 * L / 2;
    w.add({ id: 'Rt', label: 'Design truck, rear axle over the bearing, axles 14 ft apart', sym: 'R_{truck}', eq: '32 + 32\\frac{L - 14}{L} + 8\\frac{L - 28}{L}', sub: `32 + 32\\frac{${n(pos(L - 14), 1)}}{${n(L, 2)}} + 8\\frac{${n(pos(L - 28), 1)}}{${n(L, 2)}}`, value: Rt, unit: 'kip', d: 2, ref: `${A10} Art. 3.6.1.2.2` });
    w.add({ id: 'Rm', label: 'Design tandem, one axle over the bearing, axles 4 ft apart', sym: 'R_{tandem}', eq: '25 + 25\\frac{L - 4}{L}', sub: `25 + 25\\frac{${n(pos(L - 4), 1)}}{${n(L, 2)}}`, value: Rm, unit: 'kip', d: 2, ref: `${A10} Art. 3.6.1.2.3` });
    w.add({ id: 'Rl', label: 'Design lane load on the whole span', sym: 'R_{lane}', eq: '\\frac{0.64L}{2}', sub: `\\frac{0.64(${n(L, 2)})}{2}`, value: Rl, unit: 'kip', d: 2, ref: `${A10} Art. 3.6.1.2.4` });
    const Rv = Math.max(Rt, Rm);
    const R1 = w.add({ id: 'R1', label: 'Reaction of one lane, with the dynamic load allowance on the truck or tandem', sym: 'R_{LL+IM}', eq: '\\max(R_{truck}, R_{tandem})(1 + IM) + R_{lane}', sub: `${n(Rv, 2)}(1 + ${n(IM, 2)}) + ${n(Rl, 2)}`, value: Rv * (1 + IM) + Rl, unit: 'kip', d: 2, ref: `${A10} Art. 3.6.2.1; ${FH} §4.3.5.3.2`,
      note: IM > 0 ? 'The dynamic load allowance is applied, as the guide directs for the superstructure live load on the abutment.' : 'IM = 0 entered: the guide applies the dynamic load allowance to the superstructure live load.' });
    const NLa = lanesOf(b.road), NL = P.loads.lanes > 0 ? Math.round(P.loads.lanes) : NLa;
    w.add({ id: 'NL', label: P.loads.lanes > 0 ? 'Design lanes (entered)' : 'Design lanes from the clear roadway width', sym: 'N_{L}', eq: P.loads.lanes > 0 ? '' : '\\text{int}(w/12)', sub: P.loads.lanes > 0 ? '' : `\\text{int}(${n(b.road, 2)}/12)`, value: NL, unit: 'lanes', d: 0, ref: `${A10} Art. 3.6.1.1.1`, note: !(P.loads.lanes > 0) && b.road >= 20 && b.road < 24 ? 'A roadway 20 to 24 ft wide has two design lanes, each half the roadway width.' : '' });
    let best = { N: 1, v: 0 }; for (let k = 1; k <= NL; k++) { const v = k * MPF(k); if (v > best.v + 1e-9) best = { N: k, v }; }
    w.add({ id: 'mN', label: `Lanes loaded × multiple presence factor, the largest of 1 to ${NL} lanes`, sym: 'mN', eq: 'm \\times N', sub: `${n(MPF(best.N), 2)}(${best.N})`, value: best.v, unit: 'lanes', d: 2, ref: `${A10} Table 3.6.1.1.2-1` });
    const R = w.add({ id: 'R', label: 'Live load on the abutment', sym: 'Q_{LL}', eq: 'mN \\, R_{LL+IM}', sub: `${n(best.v, 2)}(${n(R1, 2)})`, value: best.v * R1, unit: 'kip', d: 1, ref: `${FH} §4.3.5.3.2`,
      note: 'The girders\' own live load reactions are not summed: each carries a distribution factor for its worst lane position, so their sum is more than the lanes on the bridge.' });
    return { Rt, Rm, Rl, R1, NL, N: best.N, mN: best.v, R, steps: w.steps };
  }

  /* strip(P): the concrete end diaphragm on its footing. Transverse (along the bridge) dimensions are measured from the front of the
     footing (the span side); the girders bear at the middle of the diaphragm. */
  function strip(P) {
    const w = S().work('st'), b = P.bridge, d = P.dia, cs = Math.cos(b.skew * D2R), gc = d.gc / 1000;
    const Ls = w.add({ id: 'Ls', label: 'Length of the strip along the abutment', sym: 'L_{s}', eq: 'W_{bridge} / \\text{cos}\\,\\theta', sub: `${n(b.width, 2)} / \\text{cos}\\,${n(b.skew, 1)}^{\\circ}`, value: b.width / cs, unit: 'ft', d: 2 });
    const hd = w.add({ id: 'hd', label: 'Height of the end diaphragm above the footing: girder seat pad, girder, haunch' + (d.top ? ', part above the deck underside' : ''), sym: 'h_{d}', eq: `(t_{pad} + d_{g} + t_{h}${d.top ? ' + h_{top}' : ''})/12`, sub: `(${n(d.pad, 2)} + ${n(b.depth, 2)} + ${n(b.haunch, 2)}${d.top ? ` + ${n(d.top, 2)}` : ''})/12`, value: (d.pad + b.depth + b.haunch + (d.top || 0)) / 12, unit: 'ft', d: 3 });
    const tf = d.tf / 12, W1 = gc * d.b * tf * Ls, W2 = gc * d.w * hd * Ls, Vd = b.nG * (d.Ag || 0) / 144 * (d.embL || 0), W3 = gc * Vd, ck = d.cheek || 0;
    w.add({ id: 'W1', label: 'Footing of the strip', sym: 'W_{ftg}', eq: '\\gamma_{c} b t_{f} L_{s}', sub: `${n(gc, 3)}(${n(d.b, 2)})(${n(tf, 3)})(${n(Ls, 2)})`, value: W1, unit: 'kip', d: 1 });
    w.add({ id: 'W2', label: 'End diaphragm (concrete encasement of the girder ends)', sym: 'W_{dia}', eq: '\\gamma_{c} w_{d} h_{d} L_{s}', sub: `${n(gc, 3)}(${n(d.w, 2)})(${n(hd, 3)})(${n(Ls, 2)})`, value: W2, unit: 'kip', d: 1 });
    if (W3) w.add({ id: 'W3', label: 'Concrete displaced by the embedded girder ends (their weight is in the girder loads)', sym: 'W_{disp}', eq: '\\gamma_{c} N_{g} \\frac{A_{g}}{144} \\ell_{e}', sub: `${n(gc, 3)}(${b.nG})\\frac{${n(d.Ag, 1)}}{144}(${n(d.embL, 2)})`, value: W3, unit: 'kip', d: 1 });
    const WD = w.add({ id: 'WD', label: 'Weight of the concrete strip' + (ck ? ', with the cheek walls and other concrete entered' : ''), sym: 'W_{D}', eq: `W_{ftg} + W_{dia}${W3 ? ' - W_{disp}' : ''}${ck ? ' + W_{ck}' : ''}`, sub: `${n(W1, 1)} + ${n(W2, 1)}${W3 ? ` - ${n(W3, 1)}` : ''}${ck ? ` + ${n(ck, 1)}` : ''}`, value: W1 + W2 - W3 + ck, unit: 'kip', d: 1,
      note: W3 ? '' : 'The concrete displaced by the embedded girder ends is not deducted (conservative).' });
    const xg = d.off + d.w / 2, xD = WD ? (W1 * d.b / 2 + (W2 - W3 + ck) * xg) / WD : d.b / 2;
    return { Ls, hd, tf, W1, W2, W3, WD, xg, xD, cs, s: b.S / cs, steps: w.steps };
  }

  /* bed(P, i): the loads and pressures on the bearing bed and the approach for abutment i */
  function bed(P, i) {
    const M = window.GRSModel, a = M.abutOf(P, i), b = P.bridge, d = P.dia, L = P.loads, st = strip(P), ll = hl93(P);
    const w = S().work('ld');
    const manual = L.llMode === 'manual', QLL0 = manual ? L.LL : ll.R, PL = L.PL || 0;
    const QDC = w.add({ id: 'QDC', label: 'Dead load DC on the bed: girders, deck, barriers and the concrete strip', sym: 'Q_{DC}', eq: 'DC_{super} + W_{D}', sub: `${n(L.DC, 1)} + ${n(st.WD, 1)}`, value: L.DC + st.WD, unit: 'kip', d: 1 });
    const QDW = w.add({ id: 'QDW', label: 'Wearing surface and utilities DW', sym: 'Q_{DW}', value: L.DW, unit: 'kip', d: 1 });
    const QLL = w.add({ id: 'QLL', label: manual ? 'Live load on the abutment (entered)' : 'Live load on the abutment' + (PL ? ' with the pedestrian load' : ''), sym: 'Q_{LL}', eq: PL ? 'Q_{LL} + PL' : '', sub: PL ? `${n(QLL0, 1)} + ${n(PL, 1)}` : '', value: QLL0 + PL, unit: 'kip', d: 1, note: manual ? '' : 'See §ll.R.' });
    /* line loads (kip/ft of strip) and their place; the resultant's eccentricity in the width b narrows the pressure (Meyerhof) */
    const press = (gD, gW, gL) => {
      const V = (gD * QDC + gW * QDW + gL * QLL) / st.Ls, mx = (gD * (L.DC * st.xg + st.WD * st.xD) + (gW * QDW + gL * QLL) * st.xg) / st.Ls;
      const x = V ? mx / V : d.b / 2, e = Math.abs(x - d.b / 2), be = Math.max(d.b - 2 * e, 0.01 * d.b);
      return { V, x, e, be, q: V / be };
    };
    const A = d.b * st.Ls; w.add({ id: 'A', label: 'Bearing area of the strip', sym: 'A_{s}', eq: 'b L_{s}', sub: `${n(d.b, 2)}(${n(st.Ls, 2)})`, value: A, unit: 'ft^{2}', d: 1, ref: `${FH} §4.3.4` });
    const sv = press(1, 1, 1), sD = press(1, 1, 0), f = press(LF.DCx, LF.DWx, LF.LL), ecc = Math.max(sv.e, sD.e, f.e) > 1e-6;
    if (ecc) w.add({ id: 'e', label: 'Eccentricity of the service load in the width of the strip; the pressure acts on b − 2e', sym: 'e_{s}', eq: '|x_{s} - b/2|', sub: `|${n(sv.x, 3)} - ${n(d.b / 2, 3)}|`, value: sv.e, unit: 'ft', d: 3, note: 'The girders bear at the middle of the diaphragm. Centre the diaphragm on the footing for a uniform pressure.' });
    const bT = p => (ecc ? `(${n(d.b, 2)} - 2(${n(p.e, 3)}))` : `(${n(d.b, 2)})`), bS = ecc ? '(b - 2e)' : 'b';
    const qDL = w.add({ id: 'qDL', label: 'Dead load pressure on the bed', sym: 'q_{DL}', eq: `\\frac{Q_{DC} + Q_{DW}}{L_{s}${bS}}`, sub: `\\frac{${n(QDC, 1)} + ${n(QDW, 1)}}{(${n(st.Ls, 2)})${bT(sD)}}`, value: sD.q, unit: 'ksf', d: 3, ref: `${FH} §4.3.5.2.1` });
    const qLL = w.add({ id: 'qLL', label: 'Live load pressure on the bed', sym: 'q_{LL}', eq: `\\frac{Q_{LL}}{L_{s}${bS}}`, sub: `\\frac{${n(QLL, 1)}}{(${n(st.Ls, 2)})${bT(sv)}}`, value: QLL / st.Ls / sv.be, unit: 'ksf', d: 3, ref: `${FH} §4.3.5.3.2`, note: 'The live load of all lanes is spread over the whole strip, as the guide does.' });
    const qs = w.add({ id: 'qs', label: 'Service pressure on the bed', sym: 'q_{s}', eq: `\\frac{Q_{DC} + Q_{DW} + Q_{LL}}{L_{s}${bS}}`, sub: `\\frac{${n(QDC + QDW + QLL, 1)}}{(${n(st.Ls, 2)})${bT(sv)}}`, value: sv.q, unit: 'ksf', d: 3, ref: `${FH} §4.3.5.4` });
    const qu = w.add({ id: 'qu', label: 'Factored pressure on the bed, Strength I', sym: 'V_{applied,f}', eq: `\\frac{\\gamma_{DC}Q_{DC} + \\gamma_{DW}Q_{DW} + \\gamma_{LL}Q_{LL}}{L_{s}${bS}}`, sub: `\\frac{${n(LF.DCx, 2)}(${n(QDC, 1)}) + ${n(LF.DWx, 2)}(${n(QDW, 1)}) + ${n(LF.LL, 2)}(${n(QLL, 1)})}{(${n(st.Ls, 2)})${bT(f)}}`, value: f.q, unit: 'ksf', d: 3, ref: `${FH} Eq. 32; ${A10} Tables 3.4.1-1, 3.4.1-2`, note: 'DW takes its own load factor of 1.50 (the guide\'s examples put all dead load under 1.25).' });

    /* geometry of the abutment (Step 4) */
    const fc = a.face, g = { N: a.courses, hb: fc.h / 12, bb: fc.w / 12, ab: a.ab / 12, de: a.de / 12, B: a.B, D: a.D, x: a.x };
    const w2 = S().work('gm');
    g.Ha = w2.add({ id: 'Ha', label: 'Height of the GRS abutment (facing)', sym: 'H_{abut}', eq: 'N_{c} h_{block}', sub: `${g.N}(${n(fc.h, 3)}/12)`, value: g.N * g.hb, unit: 'ft', d: 3 });
    g.H = w2.add({ id: 'H', label: 'Design height, with the clear space', sym: 'H', eq: 'H_{abut} + d_{e}', sub: `${n(g.Ha, 3)} + ${n(a.de, 2)}/12`, value: g.Ha + g.de, unit: 'ft', d: 3, ref: `${FH} §4.3.4` });
    g.Bt = w2.add({ id: 'Bt', label: 'Total base width, with the facing', sym: 'B_{total}', eq: 'B + b_{block}', sub: `${n(g.B, 2)} + ${n(g.bb, 3)}`, value: g.B + g.bb, unit: 'ft', d: 2, ref: `${FH} §4.3.4` });
    g.Br = w2.add({ id: 'Br', label: 'Width of the RSF', sym: 'B_{RSF}', eq: 'B_{total} + x_{RSF}', sub: `${n(g.Bt, 2)} + ${n(g.x, 2)}`, value: g.Bt + g.x, unit: 'ft', d: 2, ref: `${FH} Fig. 19` });
    g.set = g.N * (a.batter || 0) / 12;
    g.brb = w2.add({ id: 'brb', label: 'Width of the road base and traffic over the reinforced soil', sym: 'b_{rb,t}', eq: `B - a_{b} - b${g.set ? ' - \\Delta_{batter}' : ''}`, sub: `${n(g.B, 2)} - ${n(g.ab, 3)} - ${n(d.b, 2)}${g.set ? ` - ${n(g.set, 2)}` : ''}`, value: Math.max(0, g.B - g.ab - d.b - g.set), unit: 'ft', d: 2, ref: `${FH} Fig. 22` });
    g.La = st.Ls + 2 * (a.ext || 0);

    /* surcharges and weights */
    const so = a.soil, k = v => v / 1000;
    const HrA = st.tf + st.hd + b.deckT / 12 - (d.top || 0) / 12;
    const Hrb = w.add({ id: 'Hrb', label: P.approach.mode === 'manual' ? 'Height of the integrated approach (entered)' : 'Height of the integrated approach: bottom of the strip to the top of the deck', sym: 'H_{rb}', eq: P.approach.mode === 'manual' ? '' : 't_{f} + h_{d} + t_{s}', sub: P.approach.mode === 'manual' ? '' : `${n(st.tf, 3)} + ${n(st.hd - (d.top || 0) / 12, 3)} + ${n(b.deckT, 2)}/12`, value: P.approach.mode === 'manual' ? P.approach.H : HrA, unit: 'ft', d: 3, note: 'The pavement is taken at the road base\'s unit weight.' });
    const qrb = w.add({ id: 'qrb', label: 'Road base surcharge', sym: 'q_{rb}', eq: '\\gamma_{rb} H_{rb}', sub: `${n(k(so.grb), 3)}(${n(Hrb, 3)})`, value: k(so.grb) * Hrb, unit: 'ksf', d: 3, ref: `${FH} §4.3.5.2.2` });
    const heqT = g.H <= 5 ? 4 : g.H <= 10 ? 4 - (g.H - 5) / 5 : g.H < 20 ? 3 - (g.H - 10) / 10 : 2, heq = L.heqMode === 'manual' ? L.heq : heqT;
    w.add({ id: 'heq', label: L.heqMode === 'manual' ? 'Equivalent height of soil for traffic (entered)' : 'Equivalent height of soil for traffic, interpolated for H', sym: 'h_{eq}', value: heq, unit: 'ft', d: 2, ref: `${FH} Table 8; ${A10} Table 3.11.6.4-1` });
    const qt = w.add({ id: 'qt', label: 'Traffic surcharge on the approach', sym: 'q_{t}', eq: '\\gamma_{b} h_{eq}', sub: `${n(k(so.gb), 3)}(${n(heq, 2)})`, value: k(so.gb) * heq, unit: 'ksf', d: 3, ref: `${FH} §4.3.5.3.1` });
    const W = w.add({ id: 'W', label: 'Weight of the reinforced soil, the base length B over the full height', sym: 'W', eq: '\\gamma_{r} H B', sub: `${n(k(so.gr), 3)}(${n(g.H, 3)})(${n(g.B, 2)})`, value: k(so.gr) * g.H * g.B, unit: 'kip/ft', d: 2, ref: `${FH} Eq. 15`, note: 'The longer layers above the base are not counted (conservative, as the guide does).' });
    const Wr = w.add({ id: 'Wr', label: 'Weight of the RSF', sym: 'W_{RSF}', eq: '\\gamma_{RSF} B_{RSF} D_{RSF}', sub: `${n(k(so.gRSF), 3)}(${n(g.Br, 2)})(${n(g.D, 2)})`, value: k(so.gRSF) * g.Br * g.D, unit: 'kip/ft', d: 2, ref: `${FH} Eq. 23` });
    const Wf = w.add({ id: 'Wf', label: 'Weight of the facing', sym: 'W_{face}', eq: 'N_{c}\\frac{W_{block}}{L_{block}}', sub: `${g.N}\\frac{${n(fc.W, 0)}/1000}{${n(fc.L, 3)}/12}`, value: g.N * k(fc.W) / (fc.L / 12), unit: 'kip/ft', d: 2, ref: `${FH} Eq. 8` });
    return { a, g, st, ll, manual, QDC, QDW, QLL, Q: QDC + QDW + QLL, A, sv, sD, f, press, ecc, qDL, qLL, qs, qu, Hrb, qrb, heq, qt, W, Wr, Wf,
      Kab: Ka(so.phib), Kar: Ka(so.phir), Kpr: Kp(so.phir), stepsGeom: w2.steps, steps: w.steps };
  }

  window.GRSLoads = { LF, MPF, Ka, Kp, lanesOf, hl93, strip, bed, FH, A10, D2R };
})();
