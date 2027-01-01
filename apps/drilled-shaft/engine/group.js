/* apps/drilled-shaft/engine/group.js — a group of shafts (window.DSGroup). No DOM. Created 2027-01-01.
     pmult(P) -> { pm, rows, why }   the p-multiplier of the lateral analysis: the mean of the rows (Table 10.7.2.4-1), or the entered one
     group(R, ax) -> { eta, kind, checks, steps, remarks } | null   AASHTO LRFD 10th Ed. Art. 10.8.3.6, 10.8.3.7.3, 10.7.3.11 */
(function () {
  'use strict';
  const A10 = 'AASHTO LRFD 10th Ed. ', n = (x, d) => window.SharedSteps.n(x, d), lin = (T, x) => window.DSSoil.lin(T, x, 1);
  const PM = [[[3, 0.8], [5, 1]], [[3, 0.4], [5, 0.85]], [[3, 0.3], [5, 0.7]]], ETA = { clay: [[2.5, 0.65], [6, 1]], one: [[2, 0.9], [3, 1]], sand: [[2.5, 0.67], [3, 0.8], [4, 1]] };
  function pmult(P) {
    const g = P.group; if (!g.on) return { pm: 1, rows: [] }; if (g.pm != null) return { pm: g.pm, rows: [], entered: true }; const D = P.geom.D;
    if (g.nx < 2) { if (g.ny < 2) return { pm: 1, rows: [] }; const r = lin(PM[0], g.sy / D); return { pm: r, rows: [r], line: true, s: g.sy / D }; }
    const rows = []; for (let i = 0; i < g.nx; i++) rows.push(lin(PM[Math.min(i, 2)], g.sx / D)); return { pm: rows.reduce((a, b) => a + b, 0) / g.nx, rows, s: g.sx / D };
  }
  function group(R, ax) {
    const P = R.P, g = P.group; if (!g.on) return null; const w = window.SharedSteps.work('gp'), checks = [], remarks = [], D = P.geom.D, N = g.nx * g.ny, pf = ax.str, t = pf.sum, c = P.crit; if (N < 2) return { N, one: true, checks, steps: [], remarks: ['The group has one shaft only.'] };
    const sm = Math.min(g.nx > 1 ? g.sx : Infinity, g.ny > 1 ? g.sy : Infinity), r = sm / D, by = k => pf.S.filter(s => s.kind === k).reduce((a, s) => a + window.DSAxial.phiS(P, s.kind, 'str') * s.Rn, 0) + (pf.T.kind === k ? t.fRp : 0), cl = by('clay'), sa = by('sand'), ha = by('rock') + by('igm');
    const kind = g.kind !== 'auto' ? g.kind : ha >= Math.max(cl, sa) ? 'none' : cl > sa ? 'clay' : 'sand', single = g.nx < 2 || g.ny < 2;
    if (r < 4) remarks.push(`The shafts are ${n(r, 1)} diameters apart. Below 4 diameters their interaction must be evaluated (AASHTO Article 10.8.1.2).`); if (r < 6) remarks.push('Shafts closer than 6 diameters need their order of construction in the contract documents (AASHTO Article 10.8.1.2).');
    w.add({ id: 'r', label: 'Least spacing over the diameter', sym: 's/D', eq: '\\frac{s}{D}', sub: `\\frac{${n(sm)}}{${n(D)}}`, value: r, d: 2 });
    let eta = 1, ref = '', note = ''; if (kind === 'none') note = g.kind === 'none' ? 'Set to no group reduction.' : 'Most of the resistance comes from rock or IGM: no reduction is given.'; else if (g.firm) note = 'The cap is in firm contact with the ground.'; else if (kind === 'clay') eta = lin(ETA.clay, r); else eta = lin(single ? ETA.one : ETA.sand, r);
    ref = A10 + (kind === 'clay' ? 'Arts. 10.8.3.6.2, 10.7.3.9' : kind === 'sand' ? 'Table 10.8.3.6.3-1' : 'Art. 10.8.3.6'); w.add({ id: 'eta', label: 'Group reduction factor', sym: '\\eta', value: eta, d: 2, ref, note: note || `${kind === 'clay' ? 'Mostly clay, and the cap is not in firm contact' : `Mostly sand or gravel, ${single ? 'one row' : 'several rows'}`}. Between the spacings of the code it is on a straight line.` });
    const Cs = ax.rows.filter(x => x.ls === 'str' && !x.up), C = Cs.reduce((a, b) => (!a || b.Q > a.Q ? b : a), null);
    if (C) {
      const Re = w.add({ id: 'Re', label: 'Factored resistance of one shaft in the group', sym: 'R_{R,g}', eq: '\\eta R_{R}', sub: `${n(eta)}(${n(t.fR, 0)})`, value: eta * t.fR, unit: 'kip', d: 0, ref }); w.add({ id: 'c', label: `Compression in the group, ${C.l.name}`, sym: 'Q_{u}/R_{R,g}', eq: '\\frac{Q_{u}}{R_{R,g}} \\le 1.0', sub: `\\frac{${n(C.Q, 0)}}{${n(Re, 0)}}`, value: C.Q / Re, d: 2, ok: C.Q <= Re * (1 + 1e-9), ratio: true }); checks.push({ id: 'gp.c', step: 'gp.c', label: 'Compression, one shaft of the group', ratio: C.Q / Re });
      if (kind === 'clay' && !single) { const b = block(R, pf, g, D); w.take(b.steps.map(s => Object.assign({}, s, { id: 'gp.' + s.id }))); const Rb = c.blk * b.Q, Qg = N * C.Q; w.add({ id: 'bR', label: 'Factored resistance of the block', sym: '\\phi Q_{g}', eq: '\\phi_{bl}Q_{g}', sub: `${n(c.blk)}(${n(b.Q, 0)})`, value: Rb, unit: 'kip', d: 0, ref: A10 + 'Table 10.5.5.2.4-1' }); w.add({ id: 'b', label: `Block failure, ${N} shafts`, sym: 'N Q_{u}/\\phi Q_{g}', eq: '\\frac{N Q_{u}}{\\phi Q_{g}} \\le 1.0', sub: `\\frac{${N}(${n(C.Q, 0)})}{${n(Rb, 0)}}`, value: Qg / Rb, d: 2, ok: Qg <= Rb * (1 + 1e-9), ratio: true }); checks.push({ id: 'gp.b', step: 'gp.b', label: 'Block failure of the group', ratio: Qg / Rb }); }
    }
    const U = ax.rows.filter(x => x.ls === 'str' && x.up && x.Qn > 0).reduce((a, b) => (!a || b.Qn > a.Qn ? b : a), null); if (U) uplift(R, pf, g, D, N, kind, U, w, checks);
    const pm = pmult(P); w.add({ id: 'pm', label: 'p-multiplier of the lateral analysis', sym: 'P_{m}', eq: pm.entered || pm.rows.length < 2 ? '' : '\\frac{\\sum P_{m,i}}{n}', sub: pm.entered || pm.rows.length < 2 ? '' : `\\frac{${pm.rows.map(x => n(x)).join(' + ')}}{${g.nx}}`, value: pm.pm, d: 2, ref: pm.entered ? 'entered' : A10 + 'Table 10.7.2.4-1', note: pm.entered ? '' : pm.line ? 'One line of shafts across the load.' : 'The mean of the rows: the cap makes them move together. Spacings beyond 5 diameters keep the values of 5.' });
    if (pm.s < 3 && !pm.entered) remarks.push('The p-multipliers of AASHTO start at a spacing of 3 diameters: closer shafts use the values of 3.');
    return { N, eta, kind, sm, r, pm, checks, steps: w.steps, remarks };
  }
  /* the block of a group in clay: Eqs. 10.7.3.9-1 to -3 */
  function block(R, pf, g, D) {
    const w = window.SharedSteps.work(''), a = (g.nx - 1) * g.sx + D, b = (g.ny - 1) * g.sy + D, X = Math.min(a, b), Y = Math.max(a, b), Z = R.zt - pf.zg, cl = pf.S.filter(s => s.kind === 'clay' && !s.dead), h = cl.reduce((q, s) => q + s.h, 0), su = h ? cl.reduce((q, s) => q + s.la.su * s.h, 0) / h : 0, sb = pf.T.la.type === 'clay' ? pf.T.la.su : su;
    const sd = (k, label, v) => { const alongX = (k === 'X') === (a <= b), N = alongX ? g.nx : g.ny; w.add({ id: k, label, sym: k, eq: '(n - 1)s + D', sub: `(${N} - 1)(${n(alongX ? g.sx : g.sy)}) + ${n(D)}`, value: v, unit: 'ft', d: 1 }); };
    sd('X', 'Width of the block, the shorter side', X); sd('Y', 'Length of the block', Y); w.add({ id: 'Z', label: 'Depth of the block, to the tip', sym: 'Z', value: Z, unit: 'ft', d: 1 }); w.add({ id: 'Su', label: 'Mean strength of the clay along the shafts', sym: '\\bar{S}_{u}', value: su, unit: 'ksf', d: 2, note: `Over ${n(h, 1)} ft of clay. Other soil on the sides of the block is not counted.` });
    const q = Z / X, Nc = w.add({ id: 'bNc', label: 'Bearing capacity factor of the block', sym: 'N_{c}', eq: q <= 2.5 ? '5(1 + 0.2\\frac{X}{Y})(1 + 0.2\\frac{Z}{X})' : '7.5(1 + 0.2\\frac{X}{Y})', sub: q <= 2.5 ? `5(1 + 0.2(${n(X / Y)}))(1 + 0.2(${n(q)}))` : `7.5(1 + 0.2(${n(X / Y)}))`, value: q <= 2.5 ? 5 * (1 + 0.2 * X / Y) * (1 + 0.2 * q) : 7.5 * (1 + 0.2 * X / Y), d: 2, ref: A10 + `Eq. 10.7.3.9-${q <= 2.5 ? 2 : 3}` });
    const Q = w.add({ id: 'bQ', label: 'Nominal resistance of the block', sym: 'Q_{g}', eq: '(2X + 2Y)Z_{c}\\bar{S}_{u} + XYN_{c}S_{u}', sub: `(2(${n(X, 1)}) + 2(${n(Y, 1)}))(${n(h, 1)})(${n(su)}) + ${n(X, 1)}(${n(Y, 1)})(${n(Nc)})(${n(sb)})`, value: (2 * X + 2 * Y) * h * su + X * Y * Nc * sb, unit: 'kip', d: 0, ref: A10 + 'Eq. 10.7.3.9-1' }); return { Q, steps: w.steps, X, Y, Z };
  }
  /* uplift of the group: the soil block that the shafts lift (Art. 10.7.3.11) */
  function uplift(R, pf, g, D, N, kind, U, w, checks) {
    const P = R.P, c = P.crit, a = (g.nx - 1) * g.sx + D, b = (g.ny - 1) * g.sy + D, Z = R.zt - pf.zg, gm = (R.sv(R.zt) - R.sv(pf.zg)) / Z; let Rn;
    if (kind === 'clay') { const cl = pf.S.filter(s => s.kind === 'clay' && !s.dead), F = cl.reduce((q, s) => q + s.la.su * s.h, 0), Wg = a * b * Z * gm; w.add({ id: 'uW', label: 'Effective weight of the block', sym: 'W_{g}', eq: 'XYZ\\gamma^{\\prime}', sub: `${n(a, 1)}(${n(b, 1)})(${n(Z, 1)})(${n(gm, 4)})`, value: Wg, unit: 'kip', d: 0 }); Rn = w.add({ id: 'uR', label: 'Nominal uplift resistance of the block', sym: 'R_{ug}', eq: '(2X + 2Y)\\sum S_{u}\\Delta z + W_{g}', sub: `(2(${n(a, 1)}) + 2(${n(b, 1)}))(${n(F, 1)}) + ${n(Wg, 0)}`, value: (2 * a + 2 * b) * F + Wg, unit: 'kip', d: 0, ref: A10 + 'Eq. 10.7.3.11-3' }); }
    else if (kind === 'sand') { const A1 = a * b, e = Z / 4, A2 = (a + 2 * e) * (b + 2 * e), V = Z / 3 * (A1 + A2 + Math.sqrt(A1 * A2)); Rn = w.add({ id: 'uR', label: 'Nominal uplift resistance: effective weight of the block', sym: 'R_{ug}', eq: 'V\\gamma^{\\prime}', sub: `${n(V, 0)}(${n(gm, 4)})`, value: V * gm, unit: 'kip', d: 0, ref: A10 + 'Art. 10.7.3.11', note: 'The block widens upward from the tips at 1 horizontal to 4 vertical.' }); }
    else { w.add({ id: 'uR', label: 'Uplift of the group', value: 'not worked', note: 'For shafts held by rock or IGM the cone of rock that they lift needs its own study.' }); return; }
    const Rr = c.ug * Rn, Q = N * U.Qn; w.add({ id: 'u', label: `Uplift of the group, ${U.l.name}`, sym: 'N Q_{up}/\\phi R_{ug}', eq: '\\frac{N Q_{up}}{\\phi_{ug}R_{ug}} \\le 1.0', sub: `\\frac{${N}(${n(U.Qn, 0)})}{${n(c.ug)}(${n(Rn, 0)})}`, value: Q / Rr, d: 2, ok: Q <= Rr * (1 + 1e-9), ratio: true, ref: A10 + 'Art. 10.8.3.7.3' }); checks.push({ id: 'gp.u', step: 'gp.u', label: 'Uplift of the group', ratio: Q / Rr });
  }
  window.DSGroup = { pmult, group, PM, ETA };
})();
