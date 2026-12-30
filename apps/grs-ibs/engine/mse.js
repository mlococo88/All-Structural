/* apps/grs-ibs/engine/mse.js — what AASHTO LRFD 10th Ed. would ask of this abutment if it were an MSE abutment (Arts. 11.10.2, 11.10.6.3,
   11.10.11), beside what is designed (window.GRSMse). No DOM. For information: FHWA-HRT-17-080, the method of this app, does not require it
   for layers 12 in apart or less, and none of it is a check of the design.
   compare(P, A, diff) -> { rows: [{ label, val, lim, ok, ref }], steps } ; ok null: nothing to compare. A: an abutment of engine/run.js
   ({ R, X, I, sch }). steps 'mp.*': the pullout length of the layer that is shortest against it. Units: kip, ft. */
(function () {
  'use strict';
  const S = () => window.SharedSteps, n = (x, d) => S().n(x, d), PHP = 0.70, ALPHA = 0.6;   // pullout: geosynthetic (Table 11.5.7-1); geotextile (Table 11.10.6.3.2-1)

  function compare(P, A, diff) {
    const R = A.R, X = A.X, I = A.I, g = R.g, a = R.a, so = a.soil, A1 = 'Art. ', A10 = 'AASHTO LRFD 10th Ed.', rows = [], w = S().work('mp'), f = v => n(v, 2) + ' ft';
    const add = (label, val, lim, ok, ref) => rows.push({ label, val, lim, ok, ref: A1 + ref });
    /* pullout of every layer; the friction angle at most 40 degrees */
    const ph = Math.min(so.phir, 40), Fs = 0.67 * Math.tan(ph * Math.PI / 180), ta = Math.tan((45 - ph / 2) * Math.PI / 180), N = g.N;
    const L = I.eff.map(q => { const La = Math.max(0, g.Ha - q.z) * ta, sv = so.gr / 1000 * q.z + R.qrb, Lp = q.Tf / 1000 / (PHP * Fs * ALPHA * sv * 2), Le = Math.max(3, Lp), l = A.sch.layers.find(y => y.c === N - q.i + 1); return { i: q.i, z: q.z, Tf: q.Tf, La, sv, Lp, Le, need: La + Le, L: l ? l.L : g.B }; });
    const G = L.reduce((m, q) => (q.need - q.L > m.need - m.L ? q : m)), ok = L.every(q => q.need <= q.L + 1e-9);
    w.add({ id: 'F', label: `Pullout friction factor${so.phir > 40 ? ', φ taken at 40° at most' : ''}`, sym: 'F^{*}', eq: '0.67\\tan\\,\\phi_{r}', sub: `0.67\\tan\\,${n(ph, 1)}^{\\circ}`, value: Fs, unit: '', d: 3, ref: `${A10} Fig. 11.10.6.3.2-2, Art. 11.10.6.2` });
    w.add({ id: 'La', label: `Length in the active zone, layer ${G.i} from the top (z = ${n(G.z, 2)} ft)`, sym: 'L_{a}', eq: '(H_{abut} - z)\\tan(45^{\\circ} - \\phi_{r}/2)', sub: `(${n(g.Ha, 3)} - ${n(G.z, 3)})\\tan(45^{\\circ} - ${n(ph, 1)}^{\\circ}/2)`, value: G.La, unit: 'ft', d: 2, ref: `${A10} Fig. 11.10.6.3.1-1`, note: 'The straight (Rankine) surface from the toe. AASHTO asks for a Coulomb surface with a concentrated load on top, which this comparison leaves out.' });
    w.add({ id: 'sv', label: 'Vertical stress in the resistant zone, unfactored, without traffic', sym: '\\sigma_{v}', eq: '\\gamma_{r}z + q_{rb}', sub: `${n(so.gr / 1000, 3)}(${n(G.z, 3)}) + ${n(R.qrb, 3)}`, value: G.sv, unit: 'ksf', d: 3, ref: `${A10} Art. 11.10.6.3.2` });
    w.add({ id: 'Le', label: 'Length needed behind it against pullout, at least 3 ft', sym: 'L_{e}', eq: '\\max(3, \\frac{T_{f}}{\\phi F^{*}\\alpha\\sigma_{v}CR_{c}})', sub: `\\max(3, \\frac{${n(G.Tf / 1000, 3)}}{${n(PHP, 2)}(${n(Fs, 3)})(${n(ALPHA, 1)})(${n(G.sv, 3)})(2)(1.0)})`, value: G.Le, unit: 'ft', d: 2, ref: `${A10} Eq. 11.10.6.3.2-1, Table 11.10.6.3.2-1`, note: 'T_f is this app\'s factored tension of the layer (traffic included, conservative); α = 0.6 for a geotextile.' });
    w.add({ id: 'L', label: `Length needed, layer ${G.i}, against ${n(G.L, 2)} ft in the schedule`, sym: 'L_{a} + L_{e}', eq: '', sub: `${n(G.La, 2)} + ${n(G.Le, 2)}`, value: G.need, unit: 'ft', d: 2, ref: `${A10} Art. 11.10.6.3.2` });

    const L7 = Math.max(0.7 * g.H, 8), Lx = 0.6 * (g.H + R.Hrb) + 6.5, len = A.sch.zones.map(z => z.L), lo = Math.min(...len), hi = Math.max(...len), cl = g.bb + g.ab + g.set + R.st.xg, wg = Math.min(a.wingL, a.wingR);
    add('Service pressure under the strip', n(R.qs, 2) + ' ksf', '≤ 4 ksf', R.qs <= 4 + 1e-9, 'C11.10.11');
    add('Factored pressure under the strip', n(R.qu, 2) + ' ksf', '≤ 7 ksf', R.qu <= 7 + 1e-9, 'C11.10.11');
    add('Length of the reinforcement, by height', f(lo), `≥ ${f(L7)} (0.7H, and 8 ft in practice)`, lo >= L7 - 1e-9, '11.10.2.1');
    add('Length of the reinforcement, from experience with abutments', f(lo), `≥ ${f(Lx)} (0.6(H + d) + 6.5, with d the height of the approach)`, lo >= Lx - 1e-9, 'C11.10.11');
    add('Same length over the whole height', lo === hi ? f(lo) : `${f(lo)} to ${f(hi)}`, 'one length', lo === hi, '11.10.2.1, C11.10.11');
    add('Pullout of every layer', `layer ${G.i}: ${f(G.L)}`, `≥ ${f(G.need)}, worked below`, ok, '11.10.6.3');
    add('Connection to the facing', 'friction between the units', 'the full layer tension, from tests of the connection', null, '11.10.6.2.2, 11.10.6.4.4');
    add('Factored strength of a layer', `${Math.round(I.Tff).toLocaleString('en-US')} lb/ft (0.90 T_f / 2.25)`, '0.80 of the ultimate strength over the product\'s own creep, damage and durability factors', null, '11.10.6.4.3, Table 11.5.7-1');
    add('Friction angle of the fill for the reinforcement', n(so.phir, 1) + '°', '≤ 40°', so.phir <= 40, '11.10.6.2');
    add('Centerline of bearing to the outer face of the facing', f(cl), '≥ 3.50 ft', cl >= 3.5 - 1e-9, '11.10.11');
    add('Back of the facing to the footing', n(a.ab, 1) + ' in', '≥ 6 in', a.ab >= 6 - 1e-9, '11.10.11');
    add('Same reinforcement carried along the wing walls', f(wg), `≥ ${f(0.5 * g.H)} (half the height)`, wg >= 0.5 * g.H - 1e-9, '11.10.11');
    add('Embedment in front', f(a.Df), `≥ ${f(Math.max(1, g.Ha / 10))} (H/10 on level ground) and the frost depth`, a.Df >= Math.max(1, g.Ha / 10) - 1e-9, '11.10.2.2');
    add('Eccentricity at the base', f(Math.max(0, X.min.e0)), `≤ ${f(X.lim)} (B/3)`, X.eOK, '11.6.3.3, 11.10.5.5');
    add('Differential settlement between the abutments', n(diff.r, 4) + ' of the span', '≤ 0.0020 (half of 0.004)', diff.r <= 0.002 + 1e-9, 'C11.10.11, C10.5.2.2.1');
    return { rows, layers: L, gov: G, ok, steps: w.steps };
  }
  window.GRSMse = { compare };
})();
