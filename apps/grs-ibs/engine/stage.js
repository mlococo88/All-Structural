/* apps/grs-ibs/engine/stage.js — the abutment built to the bearing bed, before the beams are set: nothing braces its top and there is no
   approach on its heel (window.GRSStage). No DOM.
     stage(P, A) -> { u, c, open, steps, stepsC }   A: an abutment of engine/run.js ({ R, X, I })
       u  with a uniform construction surcharge ('cu.*'); c  with a crane outrigger pad instead of it ('cc.*'), null without a crane
       u, c: { s1 sliding at the GRS base, s2 at the RSF base, se eccentricity, s3 bearing, t reinforcement } as demand / capacity; c also s0, s4 (the pad)
       open: a crane is ticked but its load is not entered
   Sliding, bearing and the reinforcement are worked as in engine/external.js and engine/internal.js, with the loads of this stage.
   Moments are about the middle of the RSF base, positive toward the heel. Units: kip, ft per foot of abutment. */
(function () {
  'use strict';
  const S = () => window.SharedSteps, n = (x, d) => S().n(x, d), GC = 1.5;   // load factor of construction loads

  /* a pad load p0 = Pc behind the plane at the back of the reinforced soil: spread 2 vertical to 1 horizontal, cut off at that plane.
     d0: from the plane to the pad (0 when the pad stands over it). -> thrust per foot and its moment about the depth H */
  function padThrust(Pc, b, l, d0, Ka, H) {
    const z1 = 2 * d0; if (z1 >= H) return { F: 0, M: 0, z1 };
    const f = z => Ka * Pc / ((b + d0 + z / 2) * (l + z)), N = 400, h = (H - z1) / N; let F = 0, M = 0;
    for (let i = 0; i <= N; i++) { const z = z1 + i * h, k = (i === 0 || i === N ? 1 : i % 2 ? 4 : 2) * h / 3; F += k * f(z); M += k * f(z) * (H - z); }
    return { F, M, z1 };
  }

  function stage(P, A) {
    const R = A.R, X = A.X, I = A.I, g = R.g, a = R.a, so = a.soil, re = a.reinf, LD = window.GRSLoads, LF = LD.LF, A10 = LD.A10, FH = LD.FH, PH = window.GRSExternal.PHI, IN = window.GRSInternal, T = P.stage, Kab = R.Kab, h = g.Br / 2, gr = so.gr / 1000, Hr = X.Hr, lim = g.Br / 3;
    const RC = `${A10} Art. 3.4.2.1`;

    /* work the five checks: w the collector; q uniform surcharge (ksf) or 0; pad null or { on, line, x, F1, F2 (thrusts on H and H + D_RSF), I(z) } */
    function five(w, q, pad) {
      const th = (id, H, Fb, t, key, r) => { const Fc = pad ? pad[id === 'F' ? 'F1' : 'F2'].F : q * Kab * H; return w.add({ id, label: 'Factored driving force ' + t, sym: r ? 'F_{R,RSF}' : 'F_{R}', eq: pad ? '\\gamma_{EH}F_{b} + \\gamma_{c}F_{c}' : `\\gamma_{EH}F_{b} + \\gamma_{c}q_{c}K_{ab}${r ? '(H + D_{RSF})' : 'H'}`, sub: `${n(LF.EHx, 2)}(${n(Fb, 3)}) + ${n(GC, 2)}(${n(pad ? Fc : q, 3)})${pad ? '' : `(${n(Kab, 3)})(${n(H, 3)})`}`, value: LF.EHx * Fb + GC * Fc, unit: 'kip/ft', d: 3, ref: `${FH} Eq. ${r ? 20 : 12}; ${RC}`, note: `F_b, the retained soil, is worked at §ex.${key}. No approach and no bridge yet.` }); };
      const F = th('F', g.H, X.t1.Fb, 'on the GRS', 'Fb', false), WT = w.add({ id: 'W', label: 'Factored resisting weight: the reinforced soil and the facing only', sym: 'W_{R}', eq: '\\gamma_{EV}W + \\gamma_{DC}W_{face}', sub: `${n(LF.EVn, 2)}(${n(R.W, 2)}) + ${n(LF.DCn, 2)}(${n(R.Wf, 2)})`, value: LF.EVn * R.W + LF.DCn * R.Wf, unit: 'kip/ft', d: 2, ref: `${A10} Table 3.4.1-2`, note: 'Loads on top of the reinforced soil are not counted.' });
      const R1 = PH.slide * WT * X.mu, s1 = w.add({ id: 's1', label: 'Sliding at the base of the GRS', sym: 'F_{R}/(\\Phi_{\\tau}W_{R}\\mu)', eq: '\\le 1.0', sub: `${n(F, 2)}/(${n(PH.slide, 2)}(${n(WT, 2)})(${n(X.mu, 3)}))`, value: F / R1, unit: '', d: 2, ok: F <= R1, ratio: true, ref: `${FH} Eqs. 13, 16` });
      const Fr = th('Fr', Hr, X.t2.Fb, 'on the GRS and the RSF', 'Fbr', true), R2 = PH.slide * (WT + LF.EVn * R.Wr) * X.muR;
      const s2 = w.add({ id: 's2', label: 'Sliding at the base of the RSF', sym: 'F_{R,RSF}/(\\Phi_{\\tau}(W_{R} + \\gamma_{EV}W_{RSF})\\mu_{RSF})', eq: '\\le 1.0', sub: `${n(Fr, 2)}/(${n(PH.slide, 2)}(${n(WT, 2)} + ${n(LF.EVn * R.Wr, 2)})(${n(X.muR, 3)}))`, value: Fr / R2, unit: '', d: 2, ok: Fr <= R2, ratio: true, ref: `${FH} Eqs. 21, 24` });
      /* eccentricity and bearing: the vertical loads with their largest and least factors, with and without the load on top */
      const Mc = pad ? pad.F2.M : q * Kab * Hr * Hr / 2, MD = w.add({ id: 'MD', label: 'Factored overturning moment about the middle of the RSF base', sym: 'M_{D}', eq: pad ? '\\gamma_{EH}F_{b}\\frac{H + D_{RSF}}{3} + \\gamma_{c}M_{c}' : '\\gamma_{EH}F_{b}\\frac{H + D_{RSF}}{3} + \\gamma_{c}q_{c}K_{ab}\\frac{(H + D_{RSF})^{2}}{2}', sub: `${n(LF.EHx, 2)}(${n(X.t2.Fb, 3)})\\frac{${n(Hr, 3)}}{3} + ${n(GC, 2)}${pad ? `(${n(Mc, 2)})` : `(${n(q, 3)})(${n(Kab, 3)})\\frac{${n(Hr, 3)}^{2}}{2}`}`, value: LF.EHx * X.t2.Fb * Hr / 3 + GC * Mc, unit: 'kip-ft/ft', d: 1, ref: `${FH} Eq. 28` });
      const top = pad ? { V: pad.line, x: pad.x, t: 'Crane pad' } : { V: q * g.B, x: h - g.B / 2, t: 'Surcharge' };
      const combo = (nm, EV, DC, on) => { const p = [[EV, R.W, h - g.B / 2], [EV, R.Wr, 0], [DC, R.Wf, h - (g.B + g.bb / 2)]].concat(on && top.V ? [[GC, top.V, top.x]] : []), V = p.reduce((s, y) => s + y[0] * y[1], 0), M = p.reduce((s, y) => s + y[0] * y[1] * y[2], 0), e = Math.max(0, (MD - M) / V), be = g.Br - 2 * e; return { nm, p, V, M, e, be, sig: be > 0 ? V / be : Infinity, r: be > 0 ? V / be / X.qRof(be) : Infinity }; };
      const cs = [combo('least vertical loads', LF.EVn, LF.DCn, false), combo('least vertical loads with the load on top', LF.EVn, LF.DCn, true), combo('largest vertical loads', LF.EVx, LF.DCx, false), combo('largest vertical loads with the load on top', LF.EVx, LF.DCx, true)];
      const ce = cs.reduce((m, c) => (c.e > m.e + 1e-9 ? c : m)), cb = ce.be > 0 ? cs.reduce((m, c) => (c.r > m.r + 1e-9 ? c : m)) : ce, sv = c => c.p.map(y => `${n(y[0], 2)}(${n(y[1], 2)})`).join(' + '), sm = c => c.p.filter(y => y[2]).map(y => `${n(y[0] * y[1], 2)}(${n(y[2], 2)})`).join(' + ');
      w.add({ id: 'Ve', label: `Factored vertical load, ${ce.nm}`, sym: '\\Sigma V', eq: '\\Sigma\\gamma_{i}V_{i}', sub: sv(ce), value: ce.V, unit: 'kip/ft', d: 2, ref: `${A10} Table 3.4.1-2` });
      w.add({ id: 'Me', label: 'Its moment about the middle of the RSF base', sym: '\\Sigma M', eq: '\\Sigma\\gamma_{i}V_{i}x_{i}', sub: sm(ce), value: ce.M, unit: 'kip-ft/ft', d: 1, ref: `${FH} Eq. 29`, note: 'The facing is on the toe side of the middle, so its moment is negative.' });
      w.add({ id: 'e', label: 'Eccentricity toward the toe', sym: 'e', eq: '\\frac{M_{D} - \\Sigma M}{\\Sigma V} \\ge 0', sub: `\\frac{${n(MD, 1)} - ${n(ce.M, 1)}}{${n(ce.V, 2)}}`, value: ce.e, unit: 'ft', d: 2, ref: `${FH} Eq. 27` });
      const se = w.add({ id: 'se', label: 'Eccentricity against the middle two-thirds of the base', sym: 'e/(B_{RSF}/3)', eq: '\\le 1.0', sub: `${n(ce.e, 2)}/${n(lim, 2)}`, value: ce.e / lim, unit: '', d: 2, ok: ce.e <= lim, ratio: true, ref: `${A10} Art. 11.6.3.3; ${FH} §4.1.1`, note: 'The guide needs no limit for the finished abutment and leaves the stage before the bridge to the engineer. The limit of ordinary walls is used here.' });
      const qR = X.qRof(cb.be), s3 = !(cb.be > 0) ? w.add({ id: 's3', label: `Bearing of the foundation soil, ${cb.nm}: the resultant falls outside the base`, sym: 'e/(B_{RSF}/2)', eq: '\\le 1.0', sub: `${n(cb.e, 2)}/${n(h, 2)}`, value: cb.e / h, unit: '', d: 2, ok: false, ratio: true, ref: `${FH} Eq. 25`, note: 'The abutment would overturn: no width is left to bear on the soil, so there is no pressure to compare.' }) : w.add({ id: 's3', label: `Bearing of the foundation soil, ${cb.nm}: ΣV = ${n(cb.V, 2)} kip/ft, e = ${n(cb.e, 2)} ft`, sym: '\\frac{\\Sigma V}{B_{RSF} - 2e}/q_{R}', eq: '\\le 1.0', sub: `${n(cb.sig, 2)}/${n(qR, 2)}`, value: cb.r, unit: '', d: 2, ok: cb.r <= 1, ratio: true, ref: `${FH} Eqs. 25, 30, 31`, note: 'q_R is worked as at §ex.qR, for the effective width of this stage.' });
      /* reinforcement */
      const Svi = a.face.h, Ls = []; for (let i = 1; i <= g.N; i++) { const z = i * Svi / 12, sv1 = i <= re.bedN ? Svi / 2 : Svi, k = pad ? (pad.on ? pad.q * pad.I(z) : 0) : q, sh = R.Kar * (LF.EHx * gr * z + GC * k); Ls.push({ i, z, sv: sv1, k, sh, T: sh * (sv1 / 12) / IN.fac(sv1, so.dmax) * 1000 }); }
      const G = Ls.reduce((m, L) => (L.T > m.T ? L : m)); w.add({ id: 'sh', label: `Factored lateral pressure in the GRS, the governing layer ${G.i} (z = ${n(G.z, 2)} ft)`, sym: '\\sigma_{h,f}', eq: `K_{ar}(\\gamma_{EH}\\gamma_{r}z + \\gamma_{c}${pad ? 'q_{p}I_{p}' : 'q_{c}'})`, sub: `${n(R.Kar, 4)}(${n(LF.EHx, 2)}(${n(gr, 3)})(${n(G.z, 3)}) + ${n(GC, 2)}(${n(G.k, 3)}))`, value: G.sh, unit: 'ksf', d: 3, ref: `${FH} Eqs. 41–45`, note: pad && pad.on ? `I_p = ${n(pad.I(G.z), 3)} under the middle of a strip as wide as the pad (Eqs. 5, 46, 47). The pad is taken as endless along the abutment (conservative).` : '' });
      const TR = w.add({ id: 'T', label: 'Factored required reinforcement strength', sym: 'T_{req,f}', eq: '\\frac{\\sigma_{h,f}}{0.7^{S_{v}/(6d_{max})}}S_{v}', sub: `\\frac{${n(G.sh * 1000, 0)}}{${n(IN.fac(G.sv, so.dmax), 4)}}(${n(G.sv / 12, 4)})`, value: G.T, unit: 'lb/ft', d: 0, ref: `${FH} Eq. 40` });
      const t = w.add({ id: 't', label: 'Reinforcement strength, the governing layer', sym: 'T_{req,f}/T_{f,f}', eq: '\\le 1.0', sub: `${S().g(TR)}/${S().g(I.Tff)}`, value: TR / I.Tff, unit: '', d: 2, ok: TR <= I.Tff, ratio: true, ref: `${FH} Eq. 49`, note: 'T_f,f is worked at §tr.Tff.' });
      return { s1, s2, se, s3, t };
    }

    const w = S().work('cu'), own = T.q != null, q0 = own ? T.q / 1000 : P.owner === 'ridot' ? 0.6 : R.qt;
    const q = w.add({ id: 'q', label: own ? 'Construction surcharge behind and on the abutment (entered)' : P.owner === 'ridot' ? 'Construction surcharge behind and on the abutment, the least RIDOT asks for' : 'Construction surcharge behind and on the abutment, taken as the traffic surcharge', sym: 'q_{c}', value: q0, unit: 'ksf', d: 3, ref: own ? '' : P.owner === 'ridot' ? 'RIDOT BDM (2026) §3.2.2' : `${A10} Table 3.11.6.4-1`, note: own ? '' : P.owner === 'ridot' ? 'RIDOT asks for the larger of 600 psf and the equipment expected.' : 'q_t is worked at §ld.qt.' });
    const u = five(w, q, null);
    let c = null, stepsC = []; const open = !!T.crane && !(T.Pc > 0);
    if (T.crane && T.Pc > 0) {
      const v = S().work('cc'), b = T.pb, l = T.pl, x = T.xc, on = x < g.B - 1e-9, back = x + b > g.B + 1e-9, d0 = Math.max(0, x - g.B);
      const qp = v.add({ id: 'q', label: 'Service pressure under the outrigger pad', sym: 'q_{p}', eq: '\\frac{P_{c}}{b_{p}\\ell_{p}}', sub: `\\frac{${n(T.Pc, 1)}}{${n(b, 2)}(${n(l, 2)})}`, value: T.Pc / (b * l), unit: 'ksf', d: 2, note: 'P_c is the largest outrigger or track load with the lift, including any dynamic effect, as entered.' });
      const s0 = v.add({ id: 's0', label: 'Pad pressure against 4,000 lb/ft² near the face', sym: 'q_{p}/4.0', eq: '\\le 1.0', sub: '', value: qp / 4, unit: '', d: 2, ok: qp <= 4 + 1e-9, ratio: true, ref: `${FH} §7.9.1`, note: 'The guide allows more farther from the face but gives no value, so 4 ksf is kept everywhere.' });
      const s4 = on ? v.add({ id: 's4', label: 'Factored pad pressure on the GRS', sym: '\\gamma_{c}q_{p}/(\\Phi_{cap}q_{n})', eq: '\\le 1.0', sub: `${n(GC, 2)}(${n(qp, 2)})/${n(I.qc, 2)}`, value: GC * qp / I.qc, unit: '', d: 2, ok: GC * qp <= I.qc, ratio: true, ref: `${FH} §7.9.1, Eq. 36; ${RC}`, note: 'Φ_cap·q_n is worked at §in.qc. The load factor of 1.50 also covers RIDOT\'s 1.25, and its 1.50 over a railroad (BDM §1.1.2.2).' }) : null;
      const zero = { F: 0, M: 0 }, pad = { on, q: qp, line: on ? T.Pc / (l + Hr) : 0, x: g.x + g.bb + x + b / 2 - h, F1: back ? padThrust(T.Pc, b, l, d0, Kab, g.H) : zero, F2: back ? padThrust(T.Pc, b, l, d0, Kab, Hr) : zero, I: z => { const k = b / (2 * z), al = 2 * Math.atan(k); return (al + Math.sin(al)) / Math.PI; } };
      if (back) [['Fc', pad.F1, g.H, 'the GRS', 'H'], ['Fcr', pad.F2, Hr, 'the GRS and the RSF', 'H + D_{RSF}']].forEach(([id, F, H, t, up]) => v.add({ id, label: `Thrust of the pad load on ${t}, spread 2 vertical to 1 horizontal`, sym: id === 'Fc' ? 'F_{c}' : 'F_{c,RSF}', eq: `K_{ab}\\int_{2d_{0}}^{${up}}\\frac{P_{c}\\,dz}{(b_{p} + d_{0} + z/2)(\\ell_{p} + z)}`, sub: `${n(Kab, 3)}\\int_{${n(F.z1, 2)}}^{${n(H, 2)}}\\frac{${n(T.Pc, 1)}\\,dz}{(${n(b + d0, 2)} + z/2)(${n(l, 2)} + z)}`, value: F.F, unit: 'kip/ft', d: 3, ref: `${A10} Art. 3.11.6.3, Fig. 3.11.6.3-1`, note: `d_0 is from the end of the base length B to the pad${d0 ? '' : ', zero here because the pad stands over or against it'}.${id === 'Fcr' ? ` Its moment about the base is M_c = ${n(F.M, 2)} kip-ft/ft.` : ''}` }));
      if (on) v.add({ id: 'V', label: 'Pad load on the base, spread along the abutment 2 vertical to 1 horizontal', sym: 'V_{c}', eq: '\\frac{P_{c}}{\\ell_{p} + H + D_{RSF}}', sub: `\\frac{${n(T.Pc, 1)}}{${n(l, 2)} + ${n(Hr, 3)}}`, value: pad.line, unit: 'kip/ft', d: 2, ref: `${A10} Fig. 3.11.6.3-1` });
      c = Object.assign({ on, s0, s4 }, five(v, 0, pad)); stepsC = v.steps;
    }
    return { u, c, open, q, steps: w.steps, stepsC };
  }
  window.GRSStage = { stage, padThrust, GC };
})();
