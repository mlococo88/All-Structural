/* apps/grs-ibs/engine/internal.js — Step 7 of FHWA-HRT-17-080 (§4.3.7): bearing resistance of the GRS composite, its deformation, and the
   required reinforcement strength at every layer (strength and 2 % strain), with the depth of the bearing bed (window.GRSInternal). No DOM.
   Units: kip, ft, ksf; reinforcement strengths in lb/ft. */
(function () {
  'use strict';
  const S = () => window.SharedSteps, n = (x, d) => S().n(x, d);
  const PHI = { cap: 0.45, reinf: 0.9 }, RF = 2.25;

  /* fac(Sv, dmax): 0.7^(Sv/6dmax) (Sv, dmax in in) */
  const fac = (Sv, dm) => Math.pow(0.7, Sv / (6 * dm));

  function internal(P, R) {
    const LD = window.GRSLoads, LF = LD.LF, FH = LD.FH, A10 = LD.A10, a = R.a, so = a.soil, re = a.reinf, g = R.g, Svi = a.face.h, Sv = Svi / 12, dm = so.dmax, gr = so.gr / 1000, w = S().work('in');
    const test = a.cap.mode === 'test';
    /* bearing resistance */
    const Kpr = w.add({ id: 'Kpr', label: 'Passive earth pressure coefficient, reinforced fill', sym: 'K_{pr}', eq: '\\frac{1 + \\text{sin}\\,\\phi_{r}}{1 - \\text{sin}\\,\\phi_{r}}', sub: `\\frac{1 + \\text{sin}\\,${n(so.phir, 1)}^{\\circ}}{1 - \\text{sin}\\,${n(so.phir, 1)}^{\\circ}}`, value: R.Kpr, unit: '', d: 3, ref: `${FH} Eq. 35` });
    const Fm = w.add({ id: 'Fm', label: 'Spacing and aggregate size factor', sym: '0.7^{S_{v}/(6d_{max})}', eq: '', sub: `0.7^{${n(Svi, 3)}/(6 \\times ${n(dm, 2)})}`, value: fac(Svi, dm), unit: '', d: 4, ref: `${FH} Eq. 34` });
    const qnA = w.add({ id: 'qnA', label: 'Nominal bearing resistance of the composite, analytical', sym: 'q_{n,an}', eq: '0.7^{S_{v}/(6d_{max})}\\frac{T_{f}}{S_{v}}K_{pr}', sub: `${n(Fm, 4)}\\frac{${n(re.Tf / 1000, 2)}}{${n(Sv, 4)}}(${n(Kpr, 3)})`, value: Fm * re.Tf / 1000 / Sv * Kpr, unit: 'ksf', d: 2, ref: `${FH} Eq. 34`, note: 'The primary spacing is used under the strip too (conservative, as in the guide\'s examples): the bearing bed\'s extra layers are not counted.' });
    const qn = test ? w.add({ id: 'qnT', label: 'Nominal bearing resistance of the composite, from the performance test entered', sym: 'q_{n,emp}', value: a.cap.qn, unit: 'ksf', d: 2, ref: `${FH} §4.3.7.1.1` }) : qnA;
    const qc = w.add({ id: 'qc', label: 'Factored bearing resistance of the composite', sym: '\\Phi_{cap}q_{n}', eq: '', sub: `${n(PHI.cap, 2)}(${n(qn, 2)})`, value: PHI.cap * qn, unit: 'ksf', d: 2, ref: `${FH} §4.3.7.1.2` });
    const s4 = w.add({ id: 's4', label: 'Bearing of the strip on the GRS', sym: 'V_{applied,f}/(\\Phi_{cap}q_{n})', eq: '\\le 1.0', sub: `${n(R.qu, 3)}/${n(qc, 2)}`, value: R.qu / qc, unit: '', d: 2, ok: R.qu <= qc, ratio: true, ref: `${FH} Eq. ${test ? 33 : 36}` });
    const s5 = w.add({ id: 's5', label: 'Service pressure on the bed against the target', sym: 'q_{s}/q_{s,max}', eq: '\\le 1.0', sub: `${n(R.qs, 3)}/${n(P.crit.qs, 2)}`, value: R.qs / P.crit.qs, unit: '', d: 2, ok: R.qs <= P.crit.qs, ratio: true, ref: `${FH} §4.1.2.2; ${A10} C11.10.11`, note: 'About 4 ksf is the usual limit without a performance test of the composite; a higher pressure needs the stress–strain curve.' });

    /* deformation */
    const w2 = S().work('df'), qa1 = 0.2 * qn;
    w2.add({ id: 'q1', label: 'Dead load pressure at 1 % vertical strain', sym: 'q_{DL,allow@\\epsilon=1\\%}', eq: '0.2q_{n}', sub: `0.2(${n(qn, 2)})`, value: qa1, unit: 'ksf', d: 2, ref: `${FH} Eq. 37` });
    const lim = P.crit.epsV, qaL = w2.add({ id: 'qa', label: `Dead load pressure allowed for the vertical strain limit of ${n(lim, 2)} %`, sym: 'q_{DL,allow}', eq: 'q_{DL,allow@\\epsilon=1\\%}(\\epsilon_{v,max}/1\\%)', sub: `${n(qa1, 2)}(${n(lim, 2)})`, value: qa1 * lim, unit: 'ksf', d: 2, ref: `${FH} §4.3.7.2.1`, note: 'Taken in proportion to the strain, as the guide does for 0.5 % (10 % of the capacity).' });
    const ev = test ? w2.add({ id: 'ev', label: 'Vertical strain at the dead load pressure, from the performance test entered', sym: '\\epsilon_{v}', value: a.cap.eps, unit: '\\%', d: 2, ref: `${FH} §4.3.7.2.1` })
      : w2.add({ id: 'ev', label: 'Vertical strain estimated from the dead load pressure', sym: '\\epsilon_{v}', eq: '(q_{DL}/q_{DL,allow@\\epsilon=1\\%})1\\%', sub: `${n(R.qDL, 3)}/${n(qa1, 2)}`, value: R.qDL / qa1, unit: '\\%', d: 2, ref: `${FH} §4.3.7.2.1`, note: 'Dead load only: the fill compresses as the load goes on, before traffic.' });
    const Dv = w2.add({ id: 'Dv', label: 'Vertical compression of the GRS', sym: 'D_{v}', eq: '\\epsilon_{v}H', sub: `${n(ev / 100, 5)}(${n(g.H, 3)})(12)`, value: ev / 100 * g.H * 12, unit: 'in', d: 2, ref: `${FH} §4.3.7.2.1` });
    const s6 = w2.add({ id: 's6', label: 'Vertical strain of the GRS', sym: '\\epsilon_{v}/\\epsilon_{v,max}', eq: '\\le 1.0', sub: `${n(ev, 3)}/${n(lim, 2)}`, value: ev / lim, unit: '', d: 2, ok: ev <= lim, ratio: true });
    const bv = P.dia.b + g.ab, DL = w2.add({ id: 'DL', label: 'Lateral movement of the face, no volume change', sym: 'D_{L}', eq: '\\frac{2(b + a_{b})D_{v}}{H}', sub: `\\frac{2(${n(P.dia.b, 2)} + ${n(g.ab, 3)})(${n(Dv, 3)})}{${n(g.H, 3)}}`, value: 2 * bv * Dv / g.H, unit: 'in', d: 2, ref: `${FH} Eq. 38` });
    const eL = w2.add({ id: 'eL', label: 'Lateral strain', sym: '\\epsilon_{L}', eq: '2\\epsilon_{v}', sub: `2(${n(ev, 3)})`, value: 2 * ev, unit: '\\%', d: 2, ref: `${FH} Eq. 39` });
    const s7 = w2.add({ id: 's7', label: 'Lateral strain of the GRS', sym: '\\epsilon_{L}/\\epsilon_{L,max}', eq: '\\le 1.0', sub: `${n(eL, 3)}/${n(P.crit.epsL, 2)}`, value: eL / P.crit.epsL, unit: '', d: 2, ok: eL <= P.crit.epsL, ratio: true });

    /* required reinforcement strength */
    const w3 = S().work('tr');
    const Kar = w3.add({ id: 'Kar', label: 'Active earth pressure coefficient, reinforced fill', sym: 'K_{ar}', eq: '\\frac{1 - \\text{sin}\\,\\phi_{r}}{1 + \\text{sin}\\,\\phi_{r}}', sub: `\\frac{1 - \\text{sin}\\,${n(so.phir, 1)}^{\\circ}}{1 + \\text{sin}\\,${n(so.phir, 1)}^{\\circ}}`, value: R.Kar, unit: '', d: 4, ref: `${FH} Eq. 1` });
    const Tff = w3.add({ id: 'Tff', label: 'Factored reinforcement strength', sym: 'T_{f,f}', eq: '\\Phi_{reinf}\\frac{T_{f}}{RF_{global}}', sub: `${n(PHI.reinf, 2)}\\frac{${S().g(re.Tf)}}{${n(RF, 2)}}`, value: PHI.reinf * re.Tf / RF, unit: 'lb/ft', d: 0, ref: `${FH} Eq. 48`, note: 'RF_global = 2.25 covers creep, durability and installation damage.' });
    const srf = LF.EHx * R.qrb + LF.LS * R.qt, sr = R.qrb + R.qt;
    const lat = (z, sv) => {   // z below the top of the wall (ft); sv the spacing (in)
      const at = p => { const x = p.be / (2 * z), be = Math.atan(-x), al = Math.atan(x) - be; return { al, be, I: (al + Math.sin(al) * Math.cos(al + 2 * be)) / Math.PI }; };
      const f = at(R.f), s = at(R.sv), W = gr * z * Kar;
      const o = { z, al: f.al, be: f.be, hb: Math.max(0, R.qs - sr) * s.I * Kar, hbf: Math.max(0, R.qu - srf) * f.I * Kar, hr: R.qrb * Kar, hrf: LF.EHx * R.qrb * Kar, ht: R.qt * Kar, htf: LF.LS * R.qt * Kar, hW: W, hWf: LF.EHx * W, I: f.I, Is: s.I };
      o.sh = o.hb + o.hr + o.ht + o.hW; o.shf = o.hbf + o.hrf + o.htf + o.hWf;
      const k = (sv / 12) / fac(sv, dm) * 1000;
      o.T = o.sh * k; o.Tf = o.shf * k; o.ok = o.Tf <= Tff; o.ok2 = o.T <= re.T2;
      return o;
    };
    const layers = []; for (let i = 1; i <= g.N; i++) layers.push(Object.assign({ i }, lat(i * Sv, Svi)));
    let need = 0; layers.forEach(L => { if (!L.ok || !L.ok2) need = L.i; });   // the deepest layer that needs the closer spacing
    /* the bearing bed: the primary spacing halved to its depth */
    const bed = []; for (let i = 1; i <= Math.min(g.N, re.bedN); i++) bed.push(Object.assign({ i }, lat(i * Sv, Svi / 2)));
    const inBed = i => i <= re.bedN, eff = layers.map((L, j) => (inBed(L.i) ? bed[j] : L));
    const gov = eff.reduce((m, L) => (L.Tf / Tff > m.Tf / Tff ? L : m), eff[0]), gov2 = eff.reduce((m, L) => (L.T > m.T ? L : m), eff[0]);
    const nT = v => S().g(v);
    const work = (L, id, sv, t) => {
      w3.add({ id: 'ab' + id, label: `Angles under the middle of the strip at ${t}: β_b = −tan⁻¹(b/2z), α_b = tan⁻¹(b/2z) − β_b`, sym: '\\alpha_{b}', eq: '2\\tan^{-1}\\frac{b}{2z}', sub: `2\\tan^{-1}\\frac{${n(R.f.be, 2)}}{2(${n(L.z, 3)})}`, value: L.al, unit: 'rad', d: 3, ref: `${FH} Eqs. 46, 47` });
      w3.add({ id: 'hb' + id, label: 'Factored lateral pressure of the equivalent bridge load', sym: '\\sigma_{h,bridge,f}', eq: '\\frac{V_{applied,f} - (\\gamma_{EH}q_{rb} + \\gamma_{LS}q_{t})}{\\pi}[\\alpha_{b} + \\text{sin}\\,\\alpha_{b}\\,\\text{cos}(\\alpha_{b} + 2\\beta_{b})]K_{ar}', sub: `\\frac{${n(R.qu, 3)} - ${n(srf, 3)}}{\\pi}(${n(L.I * Math.PI, 3)})(${n(Kar, 4)})`, value: L.hbf, unit: 'ksf', d: 3, ref: `${FH} Eqs. 5, 43`, note: id === 'a' ? 'Eq. 5\'s form is used; Eq. 43 as printed misplaces a parenthesis, and the guide\'s Tables 22 and 28 follow Eq. 5.' : '' });
      w3.add({ id: 'sh' + id, label: 'Factored lateral pressure in the GRS', sym: '\\sigma_{h,f}', eq: '\\gamma_{EH}\\gamma_{r}zK_{ar} + \\sigma_{h,bridge,f} + \\gamma_{EH}q_{rb}K_{ar} + \\gamma_{LS}q_{t}K_{ar}', sub: `${n(L.hWf, 3)} + ${n(L.hbf, 3)} + ${n(L.hrf, 3)} + ${n(L.htf, 3)}`, value: L.shf, unit: 'ksf', d: 3, ref: `${FH} Eqs. 41–45` });
      w3.add({ id: 'T' + id, label: `Factored required reinforcement strength at ${t}`, sym: 'T_{req,f}', eq: '\\frac{\\sigma_{h,f}}{0.7^{S_{v}/(6d_{max})}}S_{v}', sub: `\\frac{${n(L.shf * 1000, 0)}}{${n(fac(sv, dm), 4)}}(${n(sv / 12, 4)})`, value: L.Tf, unit: 'lb/ft', d: 0, ref: `${FH} Eq. 40` });
    };
    const tx = L => `layer ${L.i} (z = ${n(L.z, 2)} ft)${inBed(L.i) ? ', bearing bed spacing' : ''}`;
    work(gov, 'a', inBed(gov.i) ? Svi / 2 : Svi, tx(gov));
    const s8 = w3.add({ id: 's8', label: 'Reinforcement strength, the governing layer', sym: 'T_{req,f}/T_{f,f}', eq: '\\le 1.0', sub: `${nT(gov.Tf)}/${nT(Tff)}`, value: gov.Tf / Tff, unit: '', d: 2, ok: gov.Tf <= Tff, ratio: true, ref: `${FH} Eq. 49` });
    w3.add({ id: 'Ts', label: `Unfactored required strength, the governing layer: ${tx(gov2)}`, sym: 'T_{req}', eq: '\\frac{\\sigma_{h}}{0.7^{S_{v}/(6d_{max})}}S_{v}', sub: `\\frac{${n(gov2.sh * 1000, 0)}}{${n(fac(inBed(gov2.i) ? Svi / 2 : Svi, dm), 4)}}(${n((inBed(gov2.i) ? Sv / 2 : Sv), 4)})`, value: gov2.T, unit: 'lb/ft', d: 0, ref: `${FH} Eqs. 50–54` });
    const s9 = w3.add({ id: 's9', label: 'Reinforcement strength at 2 % strain, the governing layer', sym: 'T_{req}/T_{\\epsilon=2\\%}', eq: '\\le 1.0', sub: `${nT(gov2.T)}/${nT(re.T2)}`, value: gov2.T / re.T2, unit: '', d: 2, ok: gov2.T <= re.T2, ratio: true, ref: `${FH} §4.3.7.3.2` });
    const bedMin = Math.max(3, need);
    w3.add({ id: 'bd', label: 'Courses of bearing bed needed: every course where the primary spacing alone does not pass, at least 3', sym: 'n_{bed}', eq: '\\max(3, n_{fail})', sub: `\\max(3, ${need})`, value: bedMin, unit: 'courses', d: 0, ref: `${FH} §4.3.7.3.3` });
    return { test, Kpr, qnA, qn, qc, s4, s5, qa1, qaL, ev, Dv, s6, DL, eL, s7, Kar, Tff, layers, bed, eff, gov, gov2, s8, s9, need, bedMin, bedOK: re.bedN >= bedMin, lat, steps: w.steps, stepsDef: w2.steps, stepsT: w3.steps };
  }
  window.GRSInternal = { internal, PHI, RF, fac };
})();
