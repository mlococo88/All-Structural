/* apps/ps-bridge/engine/strmin.js — INCL-1: the Strength I MINIMUM of the Analysis tab's force effects table ("M_u −", "V_u −") with the
   minimum permanent-load factors where the permanent load reduces the effect (window.PSBStrMin). Classic script, no DOM. Created 2026-12-01
   (engineer, 2026-12-01, INCL-1: "use your judgement": fix it in a non-frozen wrapper so the columns show the true Table 3.4.1-2 minimum;
   fixlog/ps-bridge.md INCL-1).

   Code (cited, not copied): AASHTO LRFD 10th Ed. (2024)
     Art. 3.4.1      the load factors are chosen to give the extreme factored effect, both the positive and the negative extreme; where a
                     permanent load reduces the effect, its minimum factor of Table 3.4.1-2 applies (C3.4.1: one factor per load type over
                     the whole bridge, e.g. 0.90 DC + 0.65 DW + 1.75 (LL + IM) where the permanent effect is positive and the live load
                     negative)
     Table 3.4.1-2   γ_p: DC 1.25 / 0.90, DW 1.50 / 0.65 (maximum / minimum)
     Art. 1.3.2.1    η_i = η_D η_R η_I for a load at its maximum factor (Eq. 1.3.2.1-2); 1 / (η_D η_R η_I) ≤ 1.0 at its minimum (Eq. 1.3.2.1-3)

   What changes: the frozen engine (pbd-compute.js computeAll, "Force-effect diagrams") forms the two Strength I branches at every station as
     M_StrI_neg = η (1.25 M_DC + 1.50 M_DW + 1.75 m M_LL−),  V_StrI_neg = η (1.25 V_DC + 1.50 V_DW + 1.75 m V_LL−)
   i.e. the maximum γ_p on the minimum (algebraically smallest) branch. Here, after the whole chain (engine/holddown.js compute), each
   permanent part Q at the station takes
     Q > 0 (it raises the effect, so it reduces the minimum):  η_min γ_min Q,  η_min = min(1, 1 / η)
     Q ≤ 0 (it lowers the effect):                              η γ_max Q
   with the parts DC (girder + DC1 + DC2, M_DC / V_DC) and DW (M_DW / V_DW). The live-load part (with the pedestrian load, the owner's m)
   is the engine's own: LL = X_StrI_neg / η − (the engine's dead part). A girder with a noncomposite utility (engine/ut.js, R.ut): M_DC holds
   UT and UF (they ride in w_NC); they are taken out of DC and take their own factors as parts (UT 1.50 / 0.65 as DW; the allowance UF 1.25
   or absent), and the engine's dead part is engine/ut.js's (moment: UT at its relieving factor and UF absent; shear: UT at 1.50 / 0.65 as it
   adds), so the copy's arithmetic is undone exactly.
   M_StrI_pos, V_StrI_pos and every other value are unchanged. NO check, rating or other value reads these two columns: they are shown in
   the Analysis tab's table, its selected-station card and graphic, the Flexure tab's M_u − line (the pier check takes cont.MuN), the 3D view
   diagram and the DXF analysis sheet (fixlog INCL-1).

   apply(inp, R) -> R with R.diagrams[i].M_StrI_neg / V_StrI_neg replaced and R.strMin = { eta, etaMin, nM, nV, M0, V0 } (M0 / V0: the
     engine's values, by station); parts(R, i, e) -> the parts of station i for effect e ('M' | 'V'); steps(add, R, i, e, h): the worked
     step (Analysis tab, ids an.MuMin / an.VuMin, called by engine/worked.js analysis). */
(function () {
  'use strict';
  const W = typeof window !== 'undefined' ? window : globalThis;
  const A10 = 'AASHTO LRFD 10th Ed. ';
  const G = { DC: [1.25, 0.90], DW: [1.50, 0.65], UT: [1.50, 0.65], UF: [1.25, 0] };
  const num = v => (typeof v === 'number' && isFinite(v) ? v : 0);
  const etaOf = R => { const o = R && R.own; return o && typeof o.eta === 'number' && isFinite(o.eta) && o.eta > 0 ? o.eta : 1; };
  /* parts(R, i, e): { L: the station x, parts: [{ k, Q, gMax, gMin }], dead0 (the engine's dead part, before η), ll (the live part) } */
  function parts(R, i, e) {
    const r = R.diagrams[i], x = r.x, L = R.L, u = R.ut && (num(R.ut.wUT) || num(R.ut.wUF)) ? R.ut : null, M = e === 'M';
    const of = w => (M ? w * x * (L - x) / 2 : w * (L / 2 - x));   // kip-ft / kip of a line load on the girder alone (simple span), as engine/ut.js
    const QDC = M ? r.M_DC : r.V_DC, QDW = M ? r.M_DW : r.V_DW;
    const wUT = u ? num(u.wUT) : 0, wUF = u ? num(u.wUF) : 0, QUT = of(wUT), QUF = of(wUF);
    const P = [{ k: 'DC', Q: QDC - QUT - QUF }, { k: 'DW', Q: QDW }];
    if (wUT) P.push({ k: 'UT', Q: QUT }); if (wUF) P.push({ k: 'UF', Q: QUF });
    P.forEach(p => { p.gMax = G[p.k][0]; p.gMin = G[p.k][1]; });
    // the engine's dead part of the branch (engine/ut.js terms(): moment aMn, shear aV)
    let dead0 = 1.25 * QDC + 1.50 * QDW;
    if (u) {
      if (M) dead0 += ((wUT >= 0 ? 0.65 : 1.50) - 1.25) * QUT + (wUF >= 0 ? -1.25 : 0) * QUF;
      else dead0 += ((wUT >= 0 ? 1.50 : 0.65) - 1.25) * QUT;
    }
    const eta = etaOf(R), X0 = R.strMin ? (M ? R.strMin.M0 : R.strMin.V0)[i] : (M ? r.M_StrI_neg : r.V_StrI_neg);
    return { x, parts: P, dead0, ll: X0 / eta - dead0, X0 };
  }
  /* the minimum branch of station i: η LL + Σ (Q > 0 ? η_min γ_min Q : η γ_max Q) */
  function value(R, q) {
    const eta = etaOf(R), etaMin = Math.min(1, 1 / eta);
    return eta * q.ll + q.parts.reduce((s, p) => s + (p.Q > 0 ? etaMin * p.gMin * p.Q : eta * p.gMax * p.Q), 0);
  }
  function apply(inp, R) {
    if (!R || R.error || !Array.isArray(R.diagrams) || !R.diagrams.length || R.strMin) return R;
    const eta = etaOf(R), M0 = R.diagrams.map(r => r.M_StrI_neg), V0 = R.diagrams.map(r => r.V_StrI_neg);
    R.strMin = { eta, etaMin: Math.min(1, 1 / eta), nM: 0, nV: 0, M0, V0 };
    const out = R.diagrams.map((r, i) => {
      const m = value(R, parts(R, i, 'M')), v = value(R, parts(R, i, 'V'));
      if (Math.abs(m - r.M_StrI_neg) > 1e-9) R.strMin.nM++;
      if (Math.abs(v - r.V_StrI_neg) > 1e-9) R.strMin.nV++;
      return { m, v };
    });
    R.diagrams.forEach((r, i) => { r.M_StrI_neg = out[i].m; r.V_StrI_neg = out[i].v; });
    return R;
  }
  const SYM = { DC: 'DC', DW: 'DW', UT: 'UT', UF: 'UF' };
  /* steps(add, R, i, e, h): the minimum branch at station i worked (h: { n, par } of engine/worked.js) */
  function steps(add, R, i, e, h) {
    if (!R || !R.strMin || !R.diagrams[i]) return;
    const n = h.n, M = e === 'M', q = parts(R, i, e), eta = R.strMin.eta, etaMin = R.strMin.etaMin, X = M ? 'M' : 'V', d = M ? 1 : 2;
    const term = p => (p.Q > 0 ? `${n(etaMin, 4)}(${n(p.gMin, 2)})(${n(p.Q, d)})` : `${n(eta, 4)}(${n(p.gMax, 2)})(${n(p.Q, d)})`);
    const val = value(R, q), r = R.diagrams[i];
    const which = q.parts.map(p => `${SYM[p.k]} ${n(p.Q, d)} ${M ? 'kip-ft' : 'kip'}: ${p.Q > 0 ? `raises the effect, γ_min = ${n(p.gMin, 2)}` : `lowers it, γ_max = ${n(p.gMax, 2)}`}`).join('; ');
    add({ id: M ? 'MuMin' : 'VuMin', label: `Strength I minimum ${M ? 'moment' : 'shear'} at x = ${n(q.x, 2)} ft (the table's "${X}_u −")`, sym: `${X}_{u,min}`,
      eq: `\\eta\\,(1.75\\,m\\,${X}_{LL-}) + \\sum \\eta_{i}\\,\\gamma_{p,i}\\,${X}_{i}`,
      sub: `${n(eta, 4)}(${n(q.ll, d)}) + ${q.parts.map(term).join(' + ')}`, value: M ? r.M_StrI_neg : r.V_StrI_neg, unit: M ? 'kip-ft' : 'kip', d,
      ref: A10 + 'Art. 3.4.1, Table 3.4.1-2, Eq. 1.3.2.1-2 / -3',
      note: `The minimum branch: each permanent load at the factor that gives the smaller effect (Table 3.4.1-2): ${which}. η = ${n(eta, 4)}, η_min = 1/η ≤ 1.0 = ${n(etaMin, 4)}. `
        + `1.75 m ${X}_LL− = ${n(q.ll, d)} (the engine's live-load part, with the owner's m and any pedestrian load). The engine's branch with γ_p max: ${n(q.X0, d)}. No check or rating uses this value (INCL-1).` }, val);
  }
  W.PSBStrMin = { apply, parts, steps };
})();
