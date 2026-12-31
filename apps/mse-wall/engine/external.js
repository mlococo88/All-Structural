/* apps/mse-wall/engine/external.js — external stability of the reinforced soil as one block: sliding, eccentricity, bearing, squeeze
   (window.MSEExternal). No DOM. Created 2026-12-31. FHWA-HIF-24-002 (GEC 11, Aug. 2023) §4.4.8; resistance factors of AASHTO LRFD Table 11.5.7-1.
     external(R) -> { F, C: { min, max, crit, svc }, lim, bear, slide, steps…, checks }
   Units kip, ft, ksf, per foot of wall. */
(function () {
  'use strict';
  const S = () => window.SharedSteps, n = (x, d) => S().n(x, d), LD = () => window.MSELoads, { sqrt, min, max, exp, PI } = Math;
  const factors = P => { const c = P.crit; return {
    min: { name: 'Strength I, least factors', f: { EV: c.EVm, EH: c.EHm, ESv: c.ESm, ESh: c.ESm, LS: c.LS, LSo: c.LS } }, max: { name: 'Strength I, largest factors', f: { EV: c.EV, EH: c.EH, ESv: c.ES, ESh: c.ES, LS: c.LS, LSo: c.LS } },
    crit: { name: 'Strength I, least above and largest behind', f: { EV: c.EVm, EH: c.EH, ESv: c.ESm, ESh: c.ES, LS: c.LS, LSo: c.LS } }, svc: { name: 'Service I', f: { EV: 1, EH: 1, ESv: 1, ESh: 1, LS: 1, LSo: 1 } } }; };
  /* bearing capacity factors (AASHTO LRFD Table 10.6.3.1.2a-1: Prandtl, Reissner, Vesic) */
  function Nf(ph) { const t = LD().tan(ph), Nq = exp(PI * t) * LD().tan(45 + ph / 2) ** 2; return { Nq, Nc: ph < 0.01 ? 5.14 : (Nq - 1) / t, Ng: 2 * (Nq + 1) * t }; }
  /* the nominal bearing resistance for an effective width */
  function qn(P, Lp, ec) { const s = P.soil.f; if (s.qn != null) return { q: s.qn, entered: true };
    const k = s.local ? 0.67 : 1, ph = s.local ? LD().atan(0.67 * LD().tan(s.phi)) : s.phi, c = k * s.c / 1000, N = Nf(ph), Cw = s.zw == null ? 1 : 0.5 + 0.5 * min(1, max(0, s.zw) / (1.5 * Lp)), g = s.g / 1000; return { q: c * N.Nc + 0.5 * Lp * g * N.Ng * Cw, ph, c, N, Cw, g, Lp }; }
  const smin = P => ['strip', 'twowire', 'grid', 'geostrip'].includes(P.rein.cls) ? null : LD().atan(2 / 3 * LD().tan(min(P.soil.r.phi, P.soil.f.phi)));

  function external(R) {
    const P = R.P, D = LD(), { G11, A10 } = D, L = R.L, f = P.soil.f, cr = P.crit, F = D.forces(R, R.H), C = {}, FC = factors(P), checks = [];
    Object.keys(FC).forEach(k => { const q = FC[k], a = D.sum(R, F, q.f), b = D.sum(R, F, Object.assign({}, q.f, { LSo: 0 })); C[k] = { id: k, name: q.name, f: q.f, Va: a.V, ea: a.e, eb: max(0, a.e), sv: a.V / (L - 2 * max(0, a.e)), V: b.V, e: b.e, Mr: b.Mr, Mo: b.Mo, H: b.H, Mra: a.Mr }; C[k].Lp = L - 2 * C[k].eb; });
    const str = ['min', 'max', 'crit'].map(k => C[k]), w = S().work('ex'), ref = (q, k) => q.f[k];

    /* sliding: the weakest of the foundation soil, the reinforced fill and, for sheets, the face of the sheet */
    const rho = smin(P), clay = !(f.phi > 0), phs = [['the foundation soil', f.phi], ['the reinforced fill', R.pr]].concat(rho == null ? [] : [['the face of the sheet', rho]]), weak = (clay ? phs.slice(1) : phs).reduce((a, b) => (b[1] < a[1] ? b : a)), mu = D.tan(weak[1]);
    str.forEach(q => { q.Rs = mu * q.V; if (clay) { q.Lc = max(0, L - 2 * max(0, q.e)); q.Rc = min(f.c / 1000 * q.Lc, 0.5 * q.V); q.Rs = min(q.Rs, q.Rc); } q.Rr = cr.phiS * q.Rs; q.rs = q.H > 0 ? q.H / q.Rr : 0; }); const gs = str.reduce((a, b) => (b.rs > a.rs ? b : a));
    const parts = (q, id, live) => F.filter(x => x.dir === id && (live || x.k !== 'LSo')), sumT = (L1, q, k) => L1.map(x => `${n(q.f[x.k], 2)}(${n(x[k], 2)})`).join(' + ') || '0', sy = { V1: 'V_{1}', V3: 'V_{3}', VD: 'V_{D}', V2: 'V_{2}', F1V: 'F_{1V}', FDV: 'F_{DV}', F2V: 'F_{2V}', F1H: 'F_{1H}', FDH: 'F_{DH}', F2H: 'F_{2H}' }, gS = { EV: '\\gamma_{EV}', EH: '\\gamma_{EH}', ESv: '\\gamma_{ES}', ESh: '\\gamma_{ES}', LS: '\\gamma_{LS}', LSo: '\\gamma_{LS}' }, sumS = (L1, M) => L1.map(x => `${gS[x.k]}${M ? 'M_{' + sy[x.id].replace(/^(.)_\{(.*)\}$/, '$1$2') + '}' : sy[x.id]}`).join(' + ') || '0';
    w.add({ id: 'mu', label: `Friction at the base: ${weak[0]} is the weakest`, sym: '\\mu', eq: '\\tan\\,\\phi', sub: `\\tan\\,${n(weak[1], 2)}^{\\circ}`, value: mu, unit: '', d: 3, ref: `${G11} §4.4.8.9`, note: rho == null ? '' : 'Sliding on the face of a sheet: tan ρ = 2/3 tan φ, with no tests.' });
    w.add({ id: 'sV', label: `Vertical load, no live load above (${gs.name})`, sym: '\\sum V', eq: sumS(parts(gs, 'V')), sub: sumT(parts(gs, 'V'), gs, 'F'), value: gs.V, unit: 'kip/ft', ref: `${G11} Eq. 45` });
    if (clay) w.add({ id: 'sRc', label: 'Resistance of the undrained clay under the base', sym: 'R_{c}', eq: '\\text{min}(c_{u}(L - 2e), 0.5\\sum V)', sub: `\\text{min}(${n(f.c / 1000, 3)}(${n(gs.Lc, 2)}), 0.5(${n(gs.V, 2)}))`, value: gs.Rc, unit: 'kip/ft', ref: `${A10} Art. 10.6.3.4` });
    w.add({ id: 'sR', label: 'Factored sliding resistance', sym: 'R_{r}', eq: clay ? '\\phi_{\\tau}\\text{min}(\\mu\\sum V, R_{c})' : '\\phi_{\\tau}\\mu\\sum V', sub: clay ? `${n(cr.phiS, 2)}\\,\\text{min}(${n(mu * gs.V, 2)}, ${n(gs.Rc, 2)})` : `${n(cr.phiS, 2)}(${n(mu, 3)})(${n(gs.V, 2)})`, value: gs.Rr, unit: 'kip/ft', ref: `${G11} Eqs. 42, 45; ${A10} Table 11.5.7-1` });
    w.add({ id: 'sP', label: 'Factored sliding force', sym: 'P_{d}', eq: sumS(parts(gs, 'H')), sub: sumT(parts(gs, 'H'), gs, 'F'), value: gs.H, unit: 'kip/ft', ref: `${G11} Eq. 44` });
    w.add({ id: 's', label: 'Sliding, demand / capacity', sym: 'P_{d}/R_{r}', eq: '', sub: `\\frac{${n(gs.H, 2)}}{${n(gs.Rr, 2)}}`, value: gs.rs, unit: '', ok: gs.rs <= 1 + 1e-9, ratio: true, ref: '' });
    checks.push({ id: 'ex.s', label: 'Sliding', ratio: gs.rs, step: 'ex.s' });

    /* eccentricity */
    const ke = cr.ecc != null ? cr.ecc : f.rock ? 0.45 : 1 / 3, lim = ke * L, ge = str.reduce((a, b) => (b.e > a.e ? b : a));
    w.add({ id: 'eMr', label: `Resisting moment about the front of the base, no live load above (${ge.name})`, sym: '\\sum M_{r}', eq: sumS(parts(ge, 'V'), 1), sub: sumT(parts(ge, 'V'), ge, 'M'), value: ge.Mr, unit: 'kip-ft/ft', d: 1, ref: `${G11} Eqs. 58-60` });
    w.add({ id: 'eMo', label: 'Overturning moment', sym: '\\sum M_{o}', eq: sumS(parts(ge, 'H'), 1), sub: sumT(parts(ge, 'H'), ge, 'M'), value: ge.Mo, unit: 'kip-ft/ft', d: 1, ref: `${G11} Eqs. 58-60` });
    w.add({ id: 'e', label: 'Eccentricity', sym: 'e', eq: '\\frac{L}{2} - \\frac{\\sum M_{r} - \\sum M_{o}}{\\sum V}', sub: `\\frac{${n(L, 2)}}{2} - \\frac{${n(ge.Mr, 1)} - ${n(ge.Mo, 1)}}{${n(ge.V, 2)}}`, value: ge.e, unit: 'ft', ref: `${G11} Eq. 57` });
    w.add({ id: 'el', label: 'Largest eccentricity allowed', sym: 'e_{max}', eq: `${n(ke, 3)}L`, sub: `${n(ke, 3)}(${n(L, 2)})`, value: lim, unit: 'ft', ref: cr.ecc != null ? 'Entered on the Factors tab' : `${A10} Art. 11.6.3.3`, note: `${f.rock ? 'On rock: the middle nine-tenths of the base.' : 'On soil: the middle two-thirds of the base.'} GEC 11 gives ${f.rock ? '3L/8' : 'L/4'} = ${n((f.rock ? 0.375 : 0.25) * L, 2)} ft, which this wall ${ge.e <= (f.rock ? 0.375 : 0.25) * L ? 'meets too' : 'does not meet'}.` });
    w.add({ id: 'ec', label: 'Eccentricity, demand / limit', sym: 'e/e_{max}', eq: '', sub: `\\frac{${n(max(0, ge.e), 2)}}{${n(lim, 2)}}`, value: max(0, ge.e) / lim, unit: '', ok: ge.e <= lim + 1e-9, ratio: true, ref: '' });
    checks.push({ id: 'ex.ec', label: 'Eccentricity', ratio: max(0, ge.e) / lim, step: 'ex.ec' });

    /* bearing: each combination with its own effective width */
    const sl = P.geom.front !== 'level' && f.qn == null; str.forEach(q => { q.qn = q.Lp > 0 ? qn(P, q.Lp) : { q: 0, N: Nf(f.phi), c: 0, Cw: 1, g: f.g / 1000, ph: f.phi, Lp: 0 }; q.qr = cr.phiB * q.qn.q; q.rb = q.qr > 0 && q.sv > 0 ? q.sv / q.qr : Infinity; }); const gq = str.reduce((a, b) => (b.rb > a.rb ? b : a)), q = gq.qn;
    w.add({ id: 'bV', label: `Vertical load, live load everywhere (${gq.name})`, sym: '\\sum V', eq: sumS(parts(gq, 'V', 1)), sub: sumT(parts(gq, 'V', 1), gq, 'F'), value: gq.Va, unit: 'kip/ft', ref: `${G11} Eqs. 48, 50, 52` });
    w.add({ id: 'be', label: 'Eccentricity, not less than zero', sym: 'e_{b}', eq: '\\frac{L}{2} - \\frac{\\sum M_{r} - \\sum M_{o}}{\\sum V}', sub: `\\frac{${n(L, 2)}}{2} - \\frac{${n(gq.Mra, 1)} - ${n(gq.Mo, 1)}}{${n(gq.Va, 2)}}`, value: gq.eb, unit: 'ft', ref: `${G11} Eq. 46` });
    w.add({ id: 'bs', label: 'Factored bearing pressure over the effective width', sym: '\\sigma_{V}', eq: '\\frac{\\sum V}{L - 2e_{b}}', sub: `\\frac{${n(gq.Va, 2)}}{${n(L, 2)} - 2(${n(gq.eb, 2)})}`, value: gq.sv, unit: 'ksf', ref: `${G11} Eqs. 48, 50, 52` });
    if (q.entered) w.add({ id: 'bn', label: 'Nominal bearing resistance, entered', sym: 'q_{n}', eq: '', sub: '', value: q.q, unit: 'ksf', ref: 'Soil tab' });
    else { if (f.local) w.add({ id: 'bph', label: 'Reduced friction angle for local or punching shear', sym: '\\phi^{*}', eq: '\\text{atan}(0.67\\,\\tan\\,\\phi_{f})', sub: `\\text{atan}(0.67\\,\\tan\\,${n(f.phi, 1)}^{\\circ})`, value: q.ph, unit: '°', d: 1, ref: `${A10} Art. 10.6.3.1.2b`, note: 'The cohesion is also taken at 0.67 of its value.' });
      if (f.zw != null) w.add({ id: 'bw', label: 'Groundwater factor', sym: 'C_{w\\gamma}', eq: '0.5 + 0.5\\,\\text{min}(1, \\frac{z_{w}}{1.5(L - 2e_{b})})', sub: `0.5 + 0.5\\,\\text{min}(1, \\frac{${n(f.zw, 1)}}{1.5(${n(q.Lp, 2)})})`, value: q.Cw, unit: '', ref: `${A10} Table 10.6.3.1.2a-2, Art. 10.6.1.3` });
      w.add({ id: 'bn', label: 'Nominal bearing resistance', sym: 'q_{n}', eq: 'cN_{c} + 0.5(L - 2e_{b})\\gamma_{f}N_{\\gamma}' + (f.zw != null ? 'C_{w\\gamma}' : ''), sub: `${n(q.c, 3)}(${n(q.N.Nc, 1)}) + 0.5(${n(gq.Lp, 2)})(${n(q.g, 3)})(${n(q.N.Ng, 1)})${f.zw != null ? `(${n(q.Cw, 2)})` : ''}`, value: q.q, unit: 'ksf', ref: `${G11} Eq. 54; ${A10} Table 10.6.3.1.2a-1`, note: sl ? 'This equation is for level ground in front of the wall. The ground here slopes, so enter the bearing resistance on the Soil tab.' : 'The embedment is not counted.' }); }
    w.add({ id: 'br', label: 'Factored bearing resistance', sym: 'q_{r}', eq: '\\phi_{br}q_{n}', sub: `${n(cr.phiB, 2)}(${n(q.q, 2)})`, value: gq.qr, unit: 'ksf', ref: `${A10} Table 11.5.7-1` });
    w.add({ id: 'b', label: 'Bearing, demand / capacity', sym: '\\sigma_{V}/q_{r}', eq: '', sub: `\\frac{${n(gq.sv, 2)}}{${n(gq.qr, 2)}}`, value: gq.rb, unit: '', ok: gq.rb <= 1 + 1e-9, ratio: true, ref: '' });
    checks.push({ id: 'ex.b', label: 'Bearing', ratio: gq.rb, step: 'ex.b', st: sl ? 'open' : undefined });
    if (f.qs != null) { const r = C.svc.sv / f.qs; w.add({ id: 'bq', label: 'Service I pressure against the service resistance entered (settlement)', sym: '\\sigma_{V,s}/q_{s}', eq: '', sub: `\\frac{${n(C.svc.sv, 2)}}{${n(f.qs, 2)}}`, value: r, unit: '', ok: r <= 1 + 1e-9, ratio: true, ref: `${A10} Art. 10.6.2.4` }); checks.push({ id: 'ex.bq', label: 'Bearing, service', ratio: r, step: 'ex.bq' }); }
    if (f.cu != null) { const m = str.reduce((a, b) => (b.sv > a.sv ? b : a)), t = 3 * f.cu / 1000, r = m.sv / t; w.add({ id: 'q', label: 'Lateral squeeze of soft clay, demand / limit', sym: '\\sigma_{V}/(3c_{u})', eq: '', sub: `\\frac{${n(m.sv, 2)}}{3(${n(f.cu / 1000, 2)})}`, value: r, unit: '', ok: r <= 1 + 1e-9, ratio: true, ref: `${G11} Eq. 56` }); checks.push({ id: 'ex.q', label: 'Lateral squeeze', ratio: r, step: 'ex.q' }); }
    return { F, C, str, lim, gov: { s: gs, e: ge, b: gq }, mu, weak, checks, steps: w.steps };
  }
  window.MSEExternal = { external, factors, Nf, qn };
})();
