/* apps/drilled-shaft/engine/settle.js — settlement under the service load and drag load (window.DSSettle). No DOM. Created 2027-01-01.
   Load transfer: the shaft is cut in elements of at most 1 ft. Side and tip carry a share of their nominal resistance that depends on their movement:
   the trend lines of AASHTO LRFD 10th Ed. Figs. 10.8.2.2.2-1 to -4 (O'Neill and Reese, 1999) for soil; elastic up to the nominal value for rock and
   cohesive IGM (Kulhawy and Carter, 1992, as FHWA-NHI-18-024 App. C). From a movement of the tip the axial load and the movement are worked up to the top.
     settle(R, ax) -> { s, sTop, rows, curve, simple, drag, checks, steps }; frac(kind, x) the share at x = movement / diameter (%) */
(function () {
  'use strict';
  const A10 = 'AASHTO LRFD 10th Ed. ', n = (x, d) => window.SharedSteps.n(x, d), SO = () => window.DSSoil;
  /* movement / diameter (%), share of the nominal resistance */
  const CURVE = {
    clayS: [[0, 0], [0.05, 0.25], [0.1, 0.49], [0.15, 0.655], [0.2, 0.768], [0.3, 0.87], [0.4, 0.922], [0.5, 0.948], [0.6, 0.959], [0.7, 0.962], [0.8, 0.96], [1, 0.947], [1.2, 0.927], [1.4, 0.906], [1.6, 0.883], [1.8, 0.86], [2, 0.838]],
    sandS: [[0, 0], [0.1, 0.34], [0.2, 0.57], [0.25, 0.655], [0.3, 0.736], [0.35, 0.8], [0.4, 0.848], [0.5, 0.906], [0.6, 0.94], [0.7, 0.956], [0.8, 0.968], [1, 0.979], [1.2, 0.976], [1.4, 0.968], [1.6, 0.948], [1.7, 0.938]],
    gravelS: [[0, 0], [0.1, 0.24], [0.2, 0.355], [0.3, 0.412], [0.4, 0.456], [0.5, 0.494], [0.6, 0.526], [0.8, 0.586], [1, 0.633], [1.2, 0.674], [1.4, 0.709], [1.6, 0.742], [1.7, 0.756]],
    clayB: [[0, 0], [0.25, 0.21], [0.5, 0.36], [0.75, 0.5], [1, 0.6], [1.5, 0.725], [2, 0.811], [2.5, 0.868], [3, 0.903], [4, 0.948], [5, 0.968], [6, 0.978], [7, 0.982], [8, 0.985], [10, 0.985]],
    sandB: [[0, 0], [0.5, 0.158], [1, 0.305], [1.5, 0.445], [2, 0.565], [2.5, 0.669], [3, 0.755], [3.5, 0.823], [4, 0.88], [5, 1], [6, 1.105], [7, 1.212], [8, 1.306], [9, 1.395], [10, 1.473], [10.8, 1.54]],
    /* whole shaft, load over the failure threshold (FHWA-NHI-18-024 Fig. 10-10): cohesive and cohesionless */
    clayT: [[0, 0], [0.4, 0.5], [2.5, 0.93], [4, 1], [10, 1]], sandT: [[0, 0], [0.4, 0.5], [2.5, 0.8], [4, 1], [10, 1.59]]
  };
  const frac = (k, x) => SO().lin(CURVE[k], Math.abs(x), 1) * Math.sign(x), NU = 0.25;
  /* inverse of a rising curve */
  const inv = (k, y) => { const T = CURVE[k]; for (let i = 1; i < T.length; i++) if (y <= T[i][1] + 1e-12 && T[i][1] > T[i - 1][1]) return T[i - 1][0] + (T[i][0] - T[i - 1][0]) * (y - T[i - 1][1]) / (T[i][1] - T[i - 1][1]); return Infinity; };
  const sideKind = l => (l.type === 'clay' ? 'clayS' : l.type === 'sand' ? 'sandS' : l.type === 'gravel' ? 'gravelS' : ''), tipKind = l => (l.type === 'clay' ? 'clayB' : l.type === 'sand' || l.type === 'gravel' ? 'sandB' : '');

  /* the column: elements from the top of the shaft to the tip */
  function column(R, pf, all) {
    const P = R.P, Ec = window.DSSection.Ec(P.conc), E = [], put = (z1, z2, s) => { const m = Math.max(1, Math.ceil((z2 - z1) / 1 - 1e-9)), h = (z2 - z1) / m; for (let i = 0; i < m; i++) { const z = z1 + (i + 0.5) * h, D = R.D(z), A = Math.PI * D * D / 4 * 144, As = window.DSSection.steelAt(P, z - R.z0); E.push({ z, h, D, s, EA: Ec * A + (29000 - Ec) * As, W: A / 144 * h * (window.DSAxial.GC - (R.below(z) ? SO().GW : 0)) }); } };
    if (pf.za > R.z0 + 1e-6) put(R.z0, pf.za, null);
    /* rock and IGM: shear modulus and the length of each unbroken run */
    const hard = s => s.kind === 'rock' || s.kind === 'igm', run = pf.S.map(s => (hard(s) ? s.h : 0)); pf.S.forEach((s, i) => { if (!hard(s)) return; let a = i, b = i, L = s.h; while (a > 0 && hard(pf.S[a - 1])) L += pf.S[--a].h; while (b + 1 < pf.S.length && hard(pf.S[b + 1])) L += pf.S[++b].h; run[i] = L; });
    pf.S.forEach((s, i) => { const q = { f: (all ? (s.dead ? 0 : s.R0) : s.Rn) / s.h, k: sideKind(s.la), i }; if (hard(s)) { const G = SO().Em(s.la) / (2 * (1 + NU)), ze = Math.max(1, Math.log(5 * (1 - NU) * run[i] / s.D)); q.el = 2 * Math.PI * G / ze * 12; } put(s.z1, s.z2, q); });
    const T = pf.T, tk = tipKind(T.la), el = T.kind === 'rock' || T.kind === 'igm' ? SO().Em(T.la) * T.D * 12 / (1 - NU * NU) : 0; return { E, T, tip: w => (w <= 0 ? 0 : el ? Math.min(el * w, T.Rn) : T.Rn * frac(tk || 'sandB', w / (12 * T.D) * 100)) };
  }
  /* side load of an element (kip, + up) at a movement w (in, + down) against its soil */
  const shear = (e, w) => { const s = e.s; if (!s || !s.f) return 0; return e.h * (s.el ? Math.max(-s.f, Math.min(s.f, s.el * w)) : s.f * frac(s.k, w / (12 * e.D) * 100)); };
  /* from a movement of the tip up to the top; ws(z) the settlement of the soil; wt: with the weight of the shaft */
  function up(C, wTip, wt, ws, keep) {
    let w = wTip, N = C.tip(wTip); const tip = N, out = keep ? [] : null; let side = 0, W = 0;
    for (let i = C.E.length - 1; i >= 0; i--) { const e = C.E[i]; let wm = w + N * e.h * 12 / (2 * e.EA); const sv = ws ? ws(e.z) : 0; let t = shear(e, wm - sv); const N2 = N + t - (wt ? e.W : 0); wm = w + (3 * N + N2) / 4 * (e.h * 6) / e.EA; t = shear(e, wm - sv); const Nt = N + t - (wt ? e.W : 0), wn = w + (N + Nt) / 2 * e.h * 12 / e.EA; if (out) out.push({ z: e.z, h: e.h, N1: Nt, N2: N, w: wm, t, s: e.s }); side += t; W += wt ? e.W : 0; w = wn; N = Nt; }
    return { P: N, w, tip, side, wTip, W, col: out && out.reverse() };
  }
  /* the movement of the tip at which the top carries P: the first one, by stepping and halving; null when the shaft cannot carry it within 10 % of its diameter */
  function at(C, P, wt, ws) { const lim = 0.1 * C.T.D * 12, a0 = ws ? 0 : 1e-7; let a = a0; if (up(C, a, wt, ws).P > P) { if (ws) return up(C, a, wt, ws, true); let lo = -0.5, hi = a; if (up(C, lo, wt, ws).P > P) return null; for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; up(C, m, wt, ws).P < P ? lo = m : hi = m; } return up(C, hi, wt, ws, true); }
    for (let b = lim / 4000; b <= lim * 1.0001; b *= 1.18) { if (up(C, b, wt, ws).P >= P) { let lo = a, hi = b; for (let i = 0; i < 45; i++) { const m = (lo + hi) / 2; up(C, m, wt, ws).P < P ? lo = m : hi = m; } return up(C, hi, wt, ws, true); } a = b; } return null; }

  function settle(R, ax) {
    const P = R.P, pf = ax.str, c = P.crit, w = window.SharedSteps.work('st'), checks = [], o = { checks, rows: [] }, sv = P.loads.filter(l => l.ls === 'svc' && l.P > 0); o.C = column(R, pf); const C = o.C, D = pf.T.D * 12;
    const w0 = at(C, 0, true), base = w0 ? w0.w : 0, go = Pt => { const q = at(C, Pt, true); return q && { s: q.w - base, q }; };
    o.curve = []; for (let b = D * 1e-5; b <= 0.05 * D; b *= 1.13) { const q = up(C, b, true); o.curve.push({ s: q.w - base, P: q.P, side: q.side, tip: q.tip }); }
    const lim = c.sMax; if (!sv.length) { checks.push({ id: 'st.s', step: '', label: 'Settlement: no Service load', ratio: null, go: 'in|load' }); }
    else {
      const L = sv.reduce((a, b) => (b.P > a.P ? b : a)), g = go(L.P); o.load = L; o.rows = sv.map(l => { const q = go(l.P); return { l, s: q ? q.s : Infinity }; }); const Ec = w.add({ id: 'Ec', label: 'Modulus of elasticity of the concrete', sym: 'E_{c}', eq: '120{,}000\\,w_{c}^{2}(f^{\\prime}_{c})^{0.33}', sub: `120{,}000(${n(P.conc.wc, 3)})^{2}(${n(P.conc.fc, 1)})^{0.33}`, value: window.DSSection.Ec(P.conc), unit: 'ksi', d: 0, ref: A10 + 'Eq. 5.4.2.4-1' });
      w.add({ id: 'EA', label: 'Axial stiffness at the top', sym: 'EA', eq: 'E_{c}A_{g} + (E_{s} - E_{c})A_{s}', sub: `${n(Ec, 0)}(${n(Math.PI / 4 * Math.pow(12 * P.geom.D, 2), 0)}) + (29{,}000 - ${n(Ec, 0)})(${n(window.DSSection.steelAt(P, 0), 1)})`, value: C.E[0].EA / 1e6, unit: '\\times 10^{6}\\,\\text{kip}', d: 2 });
      if (!g) { o.s = Infinity; w.add({ id: 's', label: 'Settlement of the top', sym: 's', value: 'no equilibrium', note: `The shaft cannot carry the service load of ${n(L.P, 0)} kip within a movement of 10 % of its diameter.`, ok: false }); checks.push({ id: 'st.s', step: 'st.s', label: 'Settlement', ratio: Infinity }); }
      else {
        const q = g.q, el = q.w - q.wTip; o.q = q; o.sTop = g.s;
        w.add({ id: 'wt', label: `Movement of the tip under ${L.name}`, sym: 'w_{t}', value: q.wTip, unit: 'in', d: 3, ref: A10 + 'Art. 10.8.2.2.2', note: `Found by trial, so that the load at the top is ${n(L.P, 0)} kip. The effective weight of the shaft, ${n(q.W, 0)} kip, is carried too.` });
        w.add({ id: 'Rpm', label: 'Load on the tip', sym: 'R_{p,m}', eq: '\\eta_{p}R_{p}', sub: C.T.Rn ? `${n(q.tip / C.T.Rn, 3)}(${n(C.T.Rn, 0)})` : '', value: q.tip, unit: 'kip', d: 0, ref: C.T.kind === 'rock' || C.T.kind === 'igm' ? 'FHWA-NHI-18-024 App. C' : A10 + `Fig. 10.8.2.2.2-${C.T.kind === 'clay' ? 2 : 4}`, note: `At w_t/D = ${n(q.wTip / D * 100, 2)} %.` });
        w.add({ id: 'Rsm', label: 'Load on the side', sym: 'R_{s,m}', eq: '\\sum\\eta_{s}R_{s}', value: q.side, unit: 'kip', d: 0, ref: A10 + 'Figs. 10.8.2.2.2-1 and -3', note: 'The share of each length of shaft is in the table.' });
        w.add({ id: 'eq', label: 'Balance of the loads', sym: 'P', eq: 'R_{p,m} + R_{s,m} - W', sub: `${n(q.tip, 0)} + ${n(q.side, 0)} - ${n(q.W, 0)}`, value: q.P, unit: 'kip', d: 0 });
        w.add({ id: 'del', label: 'Shortening of the shaft', sym: '\\Delta_{e}', eq: '\\sum\\frac{N\\Delta z}{EA}', value: el, unit: 'in', d: 3 });
        if (base > 5e-4) w.add({ id: 's0', label: 'Movement under the weight of the shaft alone', sym: 's_{0}', value: base, unit: 'in', d: 3, note: 'It has happened before the load is applied.' });
        const st = w.add({ id: 'sst', label: 'Settlement of the top under the load', sym: 's_{st}', eq: 'w_{t} + \\Delta_{e} - s_{0}', sub: `${n(q.wTip, 3)} + ${n(el, 3)} - ${n(base, 3)}`, value: g.s, unit: 'in', d: 2 });
        o.s = w.add({ id: 's', label: 'Total settlement', sym: 's', eq: 's_{st} + s_{LT}', sub: `${n(st)} + ${n(P.sLT)}`, value: st + P.sLT, unit: 'in', d: 2, ref: A10 + 'Art. 10.8.2.2.1', note: P.sLT ? '' : 'No long-term settlement is entered.' }); w.add({ id: 'chk', label: 'Settlement against its limit', sym: 's/s_{max}', eq: '\\frac{s}{s_{max}} \\le 1.0', sub: `\\frac{${n(o.s)}}{${n(lim)}}`, value: o.s / lim, d: 2, ok: o.s <= lim * (1 + 1e-9), ratio: true, ref: A10 + 'Art. 10.5.2.2' }); checks.push({ id: 'st.s', step: 'st.chk', label: 'Settlement', ratio: o.s / lim });
        o.part = pf.S.map((s, i) => { const E = q.col.filter(e => e.s && e.s.i === i), t = E.reduce((a, e) => a + e.t, 0), wm = E.reduce((a, e) => a + e.w * e.h, 0) / s.h; return { s, w: wm, x: wm / (12 * s.D) * 100, t, r: s.Rn ? t / s.Rn : 0 }; });
      }
      o.simple = simple(R, ax, L, w);
    }
    if (P.drag.on) o.drag = drag(R, pf, w, checks, sv); o.steps = w.steps; return o;
  }
  /* the quick estimate for a shaft in soil (FHWA-NHI-18-024 Sec. 10.3.7.1): one curve of load against movement for the whole shaft */
  function simple(R, ax, L, w) {
    const pf = ax.str, T = pf.T, P = R.P, D = P.geom.D * 12; if (pf.S.some(s => s.kind === 'rock' || s.kind === 'igm') || T.kind === 'rock' || T.kind === 'igm' || T.kind === 'none') return null; const k = T.kind === 'clay' ? 'clayT' : 'sandT', fb = k === 'sandT' ? 0.71 : 1, W = ax.W.str.eff, t = ax.str.sum, F = t.Rs + fb * t.Rp, x = inv(k, (L.P + W) / F);
    w.add({ id: 'F', label: 'Quick estimate: failure threshold', sym: 'F', eq: fb < 1 ? 'R_{s} + 0.71R_{p}' : 'R_{s} + R_{p}', sub: `${n(t.Rs, 0)} + ${fb < 1 ? `0.71(${n(t.Rp, 0)})` : n(t.Rp, 0)}`, value: F, unit: 'kip', d: 0, ref: 'FHWA-NHI-18-024 Eq. 10-31', note: fb < 1 ? 'The tip resistance in sand is taken at a movement of 4 % of the diameter.' : '' });
    w.add({ id: 'Fx', label: 'Quick estimate: load over the threshold', sym: '(P + W)/F', eq: '\\frac{P + W}{F}', sub: `\\frac{${n(L.P, 0)} + ${n(W, 0)}}{${n(F, 0)}}`, value: (L.P + W) / F, d: 3 }); const s = x / 100 * D;
    w.add({ id: 'sq', label: 'Quick estimate: settlement', sym: 's_{q}', eq: isFinite(x) ? '\\delta D' : '', sub: isFinite(x) ? `${n(x / 100, 5)}(${n(D, 0)})` : '', value: isFinite(s) ? s : 'beyond the curve', unit: isFinite(s) ? 'in' : '', d: 2, ref: 'FHWA-NHI-18-024 Fig. 10-10', note: 'A comparison only, not checked. The curve is from tests of shafts 1 to 6.5 ft in diameter and 16 to 200 ft long.' });
    const Rl = SO().lin(CURVE[k], Math.min(10, P.crit.sMax / D * 100), 1) * F - W; w.add({ id: 'Rq', label: `Quick estimate: load at a settlement of ${n(P.crit.sMax)} in`, sym: 'P_{s}', eq: '\\eta F - W', sub: `${n((Rl + W) / F, 3)}(${n(F, 0)}) - ${n(W, 0)}`, value: Rl, unit: 'kip', d: 0, ref: 'FHWA-NHI-18-024 Fig. 10-10' }); return { F, W, s, x, Rl };
  }
  /* drag load by the neutral plane: the ground settles by S at its surface, in a straight line to zero at the depth z */
  function drag(R, pf, w, checks, sv) {
    const P = R.P, d = P.drag, c = P.crit; if (!(d.P > 0)) { checks.push({ id: 'st.dr', step: '', label: 'Drag load: the permanent load is not entered', ratio: null, go: 'in|load' }); return null; } const C = column(R, pf, true), g0 = pf.zg, ws = z => (z >= d.z || z < g0 ? 0 : d.S * (d.z - z) / Math.max(0.1, d.z - g0)), q = at(C, d.P, false, ws);
    if (!q) { checks.push({ id: 'st.dr', step: '', label: 'Drag load', ratio: Infinity }); return null; } let Nm = q.P, zn = pf.za; q.col.forEach(e => { if (e.N2 > Nm) { Nm = e.N2; zn = e.z + e.h / 2; } }); const DR = Nm - q.P;
    w.add({ id: 'zn', label: 'Depth of the neutral plane', sym: 'z_{n}', value: zn, unit: 'ft', d: 1, ref: A10 + 'Art. 3.11.8', note: `Where the shaft and the ground settle alike, found by trial under the permanent load of ${n(d.P, 0)} kip. The ground settles ${n(d.S)} in at its surface, in a straight line to zero at a depth of ${n(d.z, 1)} ft.` });
    w.add({ id: 'DR', label: 'Drag load', sym: 'DR', eq: 'N_{max} - P', sub: `${n(Nm, 0)} - ${n(q.P, 0)}`, value: DR, unit: 'kip', d: 0, ref: A10 + 'Arts. 3.11.8, 10.8.1.6.2', note: 'The largest axial load in the shaft less the load at its top. It is a load on the concrete and it adds settlement. It is zero at the geotechnical strength limit state (Art. 10.7.3.7).' });
    w.add({ id: 'sd', label: 'Settlement of the top with the drag load', sym: 's_{d}', value: q.w, unit: 'in', d: 2, ref: A10 + 'Art. 10.8.1.6.2' }); const s = q.w + P.sLT; w.add({ id: 'sdc', label: 'Settlement with the drag load against its limit', sym: 's/s_{max}', eq: '\\frac{s_{d} + s_{LT}}{s_{max}} \\le 1.0', sub: `\\frac{${n(q.w)} + ${n(P.sLT)}}{${n(c.sMax)}}`, value: s / c.sMax, d: 2, ok: s <= c.sMax * (1 + 1e-9), ratio: true }); checks.push({ id: 'st.d', step: 'st.sdc', label: 'Settlement with the drag load', ratio: s / c.sMax });
    return { zn, DR, Nm, q, ws };
  }
  window.DSSettle = { settle, frac, inv, CURVE, column, up, at };
})();
