/* apps/grs-ibs/engine/settlement.js — settlement of the foundation soil under the RSF (window.GRSSettlement). No DOM.
   AASHTO LRFD 10th Ed. Art. 10.6.2.4: Hough's method for cohesionless layers (10.6.2.4.2b), primary consolidation for clay (10.6.2.4.3),
   with the Boussinesq stress under the middle of a long strip (Fig. 10.6.2.4.1-1's infinite footing). Units: ksf, ft, in. */
(function () {
  'use strict';
  const S = () => window.SharedSteps, n = (x, d) => S().n(x, d);
  /* influence under the middle of a strip of width B at depth z */
  const infl = (B, z) => { if (z <= 0) return 1; const a = 2 * Math.atan(B / (2 * z)); return (a + Math.sin(a)) / Math.PI; };

  function settlement(P, R, X) {
    const A10 = 'AASHTO LRFD 10th Ed.', a = R.a, st = a.settle, g = R.g, w = S().work('se');
    /* service load on the RSF base: all vertical loads unfactored, and the eccentricity */
    const V = X.max.parts.reduce((s, q) => s + q.V, 0), MR = X.max.parts.reduce((s, q) => s + q.V * q.x, 0), t = X.t2, MD = t.Fb * X.Hr / 3 + (t.Ft + t.Fr) * X.Hr / 2;
    w.add({ id: 'V', label: 'Service vertical load on the foundation soil', sym: '\\Sigma V', eq: '\\Sigma V_{i}', sub: X.max.parts.map(q => n(q.V, 2)).join(' + '), value: V, unit: 'kip/ft', d: 2 });
    const e = w.add({ id: 'e', label: 'Eccentricity of the service load toward the toe', sym: 'e', eq: '\\frac{\\Sigma M_{D} - \\Sigma M_{R}}{\\Sigma V} \\ge 0', sub: `\\frac{${n(MD, 1)} - ${n(MR, 1)}}{${n(V, 2)}}`, value: Math.max(0, (MD - MR) / V), unit: 'ft', d: 2 });
    const Be = w.add({ id: 'Be', label: 'Effective width', sym: "B'", eq: 'B_{RSF} - 2e', sub: `${n(g.Br, 2)} - 2(${n(e, 2)})`, value: g.Br - 2 * e, unit: 'ft', d: 2 });
    const q0 = w.add({ id: 'q0', label: 'Net service pressure on the foundation soil' + (st.relief ? ', less the soil excavated' : ''), sym: 'q_{o}', eq: `\\Sigma V/B'${st.relief ? ' - \\sigma_{relief}' : ''}`, sub: `${n(V, 2)}/${n(Be, 2)}${st.relief ? ` - ${n(st.relief / 1000, 3)}` : ''}`, value: Math.max(0, V / Be - st.relief / 1000), unit: 'ksf', d: 2, note: st.relief ? '' : 'No credit is taken for the soil excavated (conservative). Enter its stress to take it.' });
    const s0 = w.add({ id: 's0', label: 'Effective overburden stress at the RSF base before the load', sym: "\\sigma'_{o,0}", eq: "\\gamma'_{f}D_{f}", sub: `${n(a.soil.gf / 1000, 4)}(${n(a.Df, 2)})`, value: a.soil.gf / 1000 * a.Df, unit: 'ksf', d: 3, note: 'From the lowest grade in front of the abutment (conservative).' });
    const rows = []; let z = 0, so = s0, tot = 0, ex = null;
    st.layers.forEach((L, i) => {
      const m = Math.max(1, Math.ceil(L.t / Math.min(5, Math.max(1, Be / 2)))), dz = L.t / m, gk = L.g / 1000;
      for (let k = 0; k < m && L.t > 0; k++) {
        const zm = z + dz / 2, s1 = so + gk * dz / 2, I = infl(Be, zm), ds = q0 * I, sf = s1 + ds; let S1;
        if (L.kind === 'clay') { const pc = Math.max(L.sp || 0, s1), H = dz * 12 / (1 + L.e0); S1 = H * (L.Cr * Math.log10(Math.min(sf, pc) / s1) + (sf > pc ? L.Cc * Math.log10(sf / pc) : 0)); }
        else S1 = dz * 12 / Math.max(1, L.C) * Math.log10(sf / s1);
        const r = { i, name: L.name, kind: L.kind, top: z, dz, zm, s1, I, ds, sf, S: S1, L }; rows.push(r); if (!ex || S1 > ex.S) ex = r; tot += S1; z += dz; so += gk * dz;
      }
    });
    if (ex) {
      w.add({ id: 'x1', label: `Stress increase in the sublayer that compresses most: ${ex.name}, ${n(ex.top, 1)} to ${n(ex.top + ex.dz, 1)} ft below the RSF`, sym: '\\Delta\\sigma_{v}', eq: '\\frac{q_{o}}{\\pi}(\\alpha + \\text{sin}\\,\\alpha),\\,\\alpha = 2\\tan^{-1}\\frac{B\'}{2z}', sub: `${n(q0, 2)}(${n(ex.I, 3)})`, value: ex.ds, unit: 'ksf', d: 2, ref: `${A10} Fig. 10.6.2.4.1-1` });
      if (ex.kind === 'clay') w.add({ id: 'x2', label: 'Consolidation of that sublayer', sym: 'S_{c}', eq: "\\frac{H_{c}}{1 + e_{o}}(C_{r}\\text{log}\\frac{\\min(\\sigma'_{f}, \\sigma'_{p})}{\\sigma'_{o}} + C_{c}\\text{log}\\frac{\\sigma'_{f}}{\\sigma'_{p}})", sub: `H_{c} = ${n(ex.dz, 2)}\\,ft, \\sigma'_{o} = ${n(ex.s1, 2)}, \\sigma'_{f} = ${n(ex.sf, 2)}, \\sigma'_{p} = ${n(Math.max(ex.L.sp, ex.s1), 2)}`, value: ex.S, unit: 'in', d: 2, ref: `${A10} Art. 10.6.2.4.3` });
      else w.add({ id: 'x2', label: 'Compression of that sublayer, Hough', sym: '\\Delta H', eq: "H_{c}\\frac{1}{C'}\\text{log}(\\frac{\\sigma'_{o} + \\Delta\\sigma_{v}}{\\sigma'_{o}})", sub: `${n(ex.dz, 2)}(12)\\frac{1}{${n(ex.L.C, 0)}}\\text{log}(\\frac{${n(ex.s1, 3)} + ${n(ex.ds, 3)}}{${n(ex.s1, 3)}})`, value: ex.S, unit: 'in', d: 2, ref: `${A10} Eqs. 10.6.2.4.2b-1, -2` });
    }
    const S1 = w.add({ id: 'S', label: 'Settlement of the foundation soil: all sublayers (table)', sym: 'S_{t}', eq: '\\Sigma\\Delta H', sub: '', value: tot, unit: 'in', d: 2, ref: `${A10} Art. 10.6.2.4`, note: 'Hough\'s method usually overestimates in dense sand. Secondary compression of clay is not computed.' });
    const lim = P.crit.setl, s = w.add({ id: 's', label: 'Settlement of the foundation soil against the limit entered', sym: 'S_{t}/S_{lim}', eq: '\\le 1.0', sub: `${n(S1, 2)}/${n(lim, 2)}`, value: S1 / lim, unit: '', d: 2, ok: S1 <= lim, ratio: true, ref: 'FHWA-HRT-17-080 §4.3.7.2.1: the limit is the engineer\'s decision' });
    return { V, e, Be, q0, s0, rows, S: S1, s, depth: z, deepOK: z >= 3 * g.Br, steps: w.steps };
  }

  /* differential between the two abutments */
  function differential(P, a, b, La, Lb) {
    const A10 = 'AASHTO LRFD 10th Ed.', w = S().work('sd'), t1 = a.S + La.Dv, t2 = b.S + Lb.Dv, raw = Math.abs(t1 - t2);
    w.add({ id: 't1', label: 'Abutment 1: foundation soil and compression of the GRS', sym: '\\delta_{1}', eq: 'S_{t} + D_{v}', sub: `${n(a.S, 2)} + ${n(La.Dv, 2)}`, value: t1, unit: 'in', d: 2 });
    w.add({ id: 't2', label: 'Abutment 2: foundation soil and compression of the GRS', sym: '\\delta_{2}', eq: 'S_{t} + D_{v}', sub: `${n(b.S, 2)} + ${n(Lb.Dv, 2)}`, value: t2, unit: 'in', d: 2 });
    const d = w.add({ id: 'd', label: 'Differential settlement between the abutments, not less than half the larger one or 0.5 in', sym: '\\delta', eq: '\\max(|\\delta_{1} - \\delta_{2}|, \\frac{1}{2}\\max(\\delta_{1}, \\delta_{2}), 0.5)', sub: `\\max(${n(raw, 2)}, ${n(Math.max(t1, t2) / 2, 2)}, 0.5)`, value: Math.max(raw, Math.max(t1, t2) / 2, 0.5), unit: 'in', d: 2, ref: `${A10} C10.6.2.4.2a`, note: 'AASHTO suggests at least 0.5 in where little settlement is computed. Half of the larger settlement is this tool\'s allowance for soil that varies between the abutments.' });
    const r = d / 12 / P.bridge.span, s = w.add({ id: 's', label: 'Angular distortion against the limit', sym: '(\\delta/L)/\\theta_{lim}', eq: '\\le 1.0', sub: `\\frac{${n(d, 2)}/(12 \\times ${n(P.bridge.span, 1)})}{${n(P.crit.diff, 4)}}`, value: r / P.crit.diff, unit: '', d: 2, ok: r <= P.crit.diff, ratio: true, ref: `FHWA-HRT-17-080 App. C (1/200); ${A10} C10.5.2.2` });
    /* RIDOT limits the settlement after construction; the share of the total is the engineer's */
    let post = null; const p = P.crit.post;
    if (P.owner === 'ridot') {
      post = { s1: null, s2: null };
      if (typeof p === 'number') {
        const ref = 'RIDOT BDM (2026) §10.3.1', T = Math.max(t1, t2), a1 = w.add({ id: 'p1', label: 'Settlement after construction, the larger abutment', sym: 'S_{post}', eq: 'p\\,\\max(\\delta_{1}, \\delta_{2})', sub: `${n(p / 100, 2)}(${n(T, 2)})`, value: p / 100 * T, unit: 'in', d: 2, ref, note: 'p is the share of the settlement after construction, as entered.' });
        post.s1 = w.add({ id: 'ps1', label: 'Settlement after construction against 1 in', sym: 'S_{post}/1.0', eq: '\\le 1.0', sub: '', value: a1, unit: '', d: 2, ok: a1 <= 1, ratio: true, ref });
        const a2 = w.add({ id: 'p2', label: 'Differential settlement after construction', sym: '\\delta_{post}', eq: 'p\\,\\delta', sub: `${n(p / 100, 2)}(${n(d, 2)})`, value: p / 100 * d, unit: 'in', d: 2, ref });
        post.s2 = w.add({ id: 'ps2', label: 'Differential settlement after construction against 0.5 in', sym: '\\delta_{post}/0.5', eq: '\\le 1.0', sub: `${n(a2, 2)}/0.5`, value: a2 / 0.5, unit: '', d: 2, ok: a2 <= 0.5 + 1e-9, ratio: true, ref, note: 'Larger movements need the State Bridge Engineer\'s approval.' });
      }
    }
    return { t1, t2, d, r, s, ok: r <= P.crit.diff, post, steps: w.steps };
  }
  window.GRSSettlement = { settlement, differential, infl };
})();
