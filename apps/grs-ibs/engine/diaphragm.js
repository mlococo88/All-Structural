/* apps/grs-ibs/engine/diaphragm.js — reinforced concrete design of the strip (footing and end diaphragm) along the abutment
   (window.GRSDiaphragm). No DOM. AASHTO LRFD 10th Ed. Section 5.

   The strip is an inverted beam: the bed pressure pushes up uniformly, the girders push down. Its own weight is uniform and is carried
   straight to the bed, so it bends the strip under the superstructure loads only. Two bounds are taken and the larger moment and shear
   of the two is used at every section:
     A  the girders as rigid supports of a continuous beam (three-moment equations, equal spans, cantilever ends);
     B  equal girder loads in equilibrium with the uniform pressure (statics only).
   Two stages: 1 the footing alone under the loads placed before the diaphragm is cast; 2 the full depth under all loads.
   Units: kip, ft, in, ksi as noted. */
(function () {
  'use strict';
  const S = () => window.SharedSteps, n = (x, d) => S().n(x, d);
  const AB = { 3: 0.11, 4: 0.20, 5: 0.31, 6: 0.44, 7: 0.60, 8: 0.79, 9: 1.00, 10: 1.27, 11: 1.56, 14: 2.25 }, DB = { 3: 0.375, 4: 0.5, 5: 0.625, 6: 0.75, 7: 0.875, 8: 1, 9: 1.128, 10: 1.27, 11: 1.41, 14: 1.693 };
  const ES = 29000;

  /* unit(nG, s, cL, cR): moments and shears of the inverted beam per 1 kip/ft of net upward load. M > 0: tension at the bottom. */
  function unit(nG, s, cL, cR) {
    const L = cL + (nG - 1) * s + cR, xs = Array.from({ length: nG }, (_, i) => cL + i * s);
    /* A: three-moment equations (support moments m_i, tension at the bottom positive) */
    const m = new Array(nG).fill(0); m[0] = cL * cL / 2; if (nG > 1) m[nG - 1] = cR * cR / 2;
    if (nG > 2) {   // m(i−1) + 4 m(i) + m(i+1) = s²/2 (equal spans, uniform load 1, tension at the bottom at the girders)
      const k = nG - 2, b = [], r = [];
      for (let i = 0; i < k; i++) { b.push(4); r.push(s * s / 2 - (i === 0 ? m[0] : 0) - (i === k - 1 ? m[nG - 1] : 0)); }
      for (let i = 1; i < k; i++) { const f = 1 / b[i - 1]; b[i] -= f; r[i] -= f * r[i - 1]; }
      for (let i = k - 1; i >= 0; i--) m[i + 1] = (r[i] - (i < k - 1 ? m[i + 2] : 0)) / b[i];
    }
    const RA = xs.map((x, i) => (i === 0 ? cL : s / 2 + (m[i - 1] - m[i]) / s * -1) + (i === nG - 1 ? cR : s / 2 + (m[i + 1] - m[i]) / s * -1));
    const RB = xs.map(() => L / nG);
    const beam = R => {
      const M = x => x * x / 2 - xs.reduce((t, xi, i) => t + (x > xi ? R[i] * (x - xi) : 0), 0);
      const Vl = i => xs[i] - R.slice(0, i).reduce((a, b) => a + b, 0), Vr = i => Vl(i) - R[i];
      const at = xs.map(M), mid = [];
      for (let i = 0; i < nG - 1; i++) { const x0 = xs[i] - Vr(i), x = Math.min(xs[i + 1], Math.max(xs[i], x0)); mid.push(M(x)); }
      const all = at.concat(mid), V = xs.reduce((t, _, i) => Math.max(t, Math.abs(Vl(i)), Math.abs(Vr(i))), 0);
      return { R, at, mid, bot: Math.max(0, ...all), top: Math.max(0, ...all.map(v => -v)), V, M, Vl, Vr };
    };
    const A = beam(RA), B = beam(RB);
    return { L, xs, A, B, bot: Math.max(A.bot, B.bot), top: Math.max(A.top, B.top), V: Math.max(A.V, B.V) };
  }

  const flex = (As, fy, fc, bc, d, h, jMax) => {
    const a = As * fy / (0.85 * fc * bc), jd = Math.min(d - a / 2, jMax || Infinity);
    const b1 = Math.min(0.85, Math.max(0.65, 0.85 - 0.05 * (fc - 4))), c = a / b1, et = 0.003 * (d - c) / c;
    const phi = et >= 0.005 ? 0.9 : et <= 0.002 ? 0.75 : 0.75 + 0.15 * (et - 0.002) / 0.003;
    return { a, jd, c, et, phi, Mr: phi * As * fy * jd / 12 };
  };

  function design(P, R) {
    const d = P.dia, b = P.bridge, st = R.st, LF = window.GRSLoads.LF, A10 = 'AASHTO LRFD 10th Ed.', w = S().work('dd'), cs = st.cs;
    const fc = d.fc, fy = d.fy, sq = Math.sqrt(fc), bf = d.b * 12, bw = d.w * 12, tf = d.tf, h = tf + st.hd * 12;
    const s = b.S / cs, cL = Math.max(0, (st.Ls - (b.nG - 1) * s) * (b.ohL + b.ohR > 0 ? b.ohL / (b.ohL + b.ohR) : 0.5)), cR = Math.max(0, st.Ls - (b.nG - 1) * s - cL);
    const u = unit(b.nG, s, cL, cR), out = { u, s, cL, cR, h, bf, bw };
    const db = k => DB[k] || 0.75, ab = k => AB[k] || 0.44;
    const w1 = w.add({ id: 'w1', label: 'Net upward line load, stage 1: girders and the loads placed before the diaphragm is cast, Strength I', sym: 'w_{u1}', eq: '\\gamma_{DC}DC_{1}/L_{s}', sub: `${n(LF.DCx, 2)}(${n(P.loads.DCs, 1)})/${n(st.Ls, 2)}`, value: LF.DCx * P.loads.DCs / st.Ls, unit: 'kip/ft', d: 2, ref: `${A10} Table 3.4.1-2`, note: 'The strip\'s own weight goes straight to the bed and does not bend it.' });
    const w2 = w.add({ id: 'w2', label: 'Net upward line load, stage 2: all superstructure loads, Strength I', sym: 'w_{u2}', eq: '(\\gamma_{DC}DC_{super} + \\gamma_{DW}Q_{DW} + \\gamma_{LL}Q_{LL})/L_{s}', sub: `(${n(LF.DCx, 2)}(${n(P.loads.DC, 1)}) + ${n(LF.DWx, 2)}(${n(R.QDW, 1)}) + ${n(LF.LL, 2)}(${n(R.QLL, 1)}))/${n(st.Ls, 2)}`, value: (LF.DCx * P.loads.DC + LF.DWx * R.QDW + LF.LL * R.QLL) / st.Ls, unit: 'kip/ft', d: 2, ref: `${A10} Table 3.4.1-1` });
    const ws = w.add({ id: 'ws', label: 'Net upward line load, stage 2, Service I', sym: 'w_{s2}', eq: '(DC_{super} + Q_{DW} + Q_{LL})/L_{s}', sub: `${n(P.loads.DC + R.QDW + R.QLL, 1)}/${n(st.Ls, 2)}`, value: (P.loads.DC + R.QDW + R.QLL) / st.Ls, unit: 'kip/ft', d: 2 });
    w.add({ id: 'k', label: `Moment and shear coefficients of the inverted beam: ${b.nG} girders at ${n(s, 2)} ft along the strip, ends ${n(cL, 2)} and ${n(cR, 2)} ft; the larger of the two bounds`, sym: 'k_{b}, k_{t}, k_{v}', eq: '', sub: `k_{b} = ${n(u.bot, 2)}\\,ft^{2}, k_{t} = ${n(u.top, 2)}\\,ft^{2}, k_{v} = ${n(u.V, 2)}\\,ft`, value: null, note: `Girders as rigid supports: k_b ${n(u.A.bot, 2)}, k_t ${n(u.A.top, 2)}, k_v ${n(u.A.V, 2)}. Equal girder loads: ${n(u.B.bot, 2)}, ${n(u.B.top, 2)}, ${n(u.B.V, 2)}. k_b: tension at the bottom (at the girders); k_t: tension at the top (between them).` });

    /* one flexure check with minimum reinforcement */
    const flexure = (id, t, Mk, wu, As, bc, dd, hh, Sm, jMax, ref2) => {
      const Mu = w.add({ id: id + 'Mu', label: `Factored moment, ${t}`, sym: 'M_{u}', eq: 'k w_{u}', sub: `${n(Mk, 2)}(${n(wu, 2)})`, value: Mk * wu, unit: 'kip-ft', d: 1 });
      const f = flex(As, fy, fc, bc, dd, hh, jMax), lim = jMax && dd - f.a / 2 > jMax;
      if (lim) w.add({ id: id + 'jd', label: `Lever arm, ${t}: limited to half the girder spacing`, sym: 'jd', eq: '\\min(d - a/2, s/2)', sub: `\\min(${n(dd - f.a / 2, 1)}, ${n(jMax, 1)})`, value: f.jd, unit: 'in', d: 1, ref: `${A10} Arts. 5.7.1.1, 5.8.2`, note: 'The strip is deep for its girder spacing, so plane sections do not hold. The bars are sized as the tie of a truss no deeper than half the spacing (an engineering limit of this tool, on the safe side of the full depth).' });
      const Mr = w.add({ id: id + 'Mr', label: `Factored flexural resistance, ${t}`, sym: 'M_{r}', eq: lim ? '\\phi A_{s}f_{y}jd' : '\\phi A_{s}f_{y}(d - a/2)', sub: `${n(f.phi, 2)}(${n(As, 2)})(${n(fy, 0)})(${lim ? n(f.jd, 1) : `${n(dd, 2)} - ${n(f.a, 2)}/2`})/12`, value: f.Mr, unit: 'kip-ft', d: 1, ref: `${A10} Arts. 5.6.3.2, 5.5.4.2`, note: `A_s = ${n(As, 2)} in², b = ${n(bc, 0)} in, f′_c = ${n(fc, 1)} ksi.` });
      const Mcr = 1.6 * 0.67 * 0.24 * sq * Sm / 12, Mm = Math.min(Mcr, 1.33 * Mu);
      w.add({ id: id + 'Mm', label: `Minimum flexural resistance, ${t}`, sym: 'M_{min}', eq: '\\min(\\gamma_{3}\\gamma_{1}f_{r}S_{c}, 1.33M_{u})', sub: `\\min(0.67(1.6)(${n(0.24 * sq, 3)})(${S().g(Sm)})/12, 1.33(${n(Mu, 1)}))`, value: Mm, unit: 'kip-ft', d: 1, ref: `${A10} Arts. 5.6.3.3, 5.4.2.6` });
      const need = Math.max(Mu, Mm);
      const r = w.add({ id: id + 's', label: `Flexure, ${t}`, sym: '\\max(M_{u}, M_{min})/M_{r}', eq: '\\le 1.0', sub: '', value: need / f.Mr, unit: '', d: 2, ok: f.Mr >= need, ratio: true, ref: ref2 });
      return { Mu, Mr, Mm, r, ok: f.Mr >= need, f };
    };
    /* stage 1: the footing alone */
    const dBot = tf - d.cover - db(d.trS) - db(d.botS) / 2, dFt = tf - 2 - db(d.stS) - db(d.ftS) / 2;
    const AsB = d.botN * ab(d.botS), AsF = d.ftN * ab(d.ftS), AsT = d.topN * ab(d.topS), Sf = bf * tf * tf / 6;
    out.f1b = flexure('a', 'footing alone, at the girders (bottom bars)', u.bot, w1, AsB, bf, dBot, tf, Sf);
    out.f1t = flexure('b', 'footing alone, between the girders (footing top bars)', u.top, w1, AsF, bf, dFt, tf, Sf);
    /* one-way shear without stirrups, general procedure */
    const V1 = w.add({ id: 'V1', label: 'Factored shear, footing alone, at the girder', sym: 'V_{u}', eq: 'k_{v}w_{u1}', sub: `${n(u.V, 2)}(${n(w1, 2)})`, value: u.V * w1, unit: 'kip', d: 1, note: 'Taken at the girder line (conservative).' });
    const dv1 = Math.max(0.9 * Math.min(dBot, dFt), 0.72 * tf), M1 = Math.max(Math.max(u.bot, u.top) * w1 * 12, V1 * dv1), es = Math.min(0.006, (M1 / dv1 + V1) / (ES * Math.min(AsB, AsF))), sxe = Math.min(80, Math.max(12, dv1 * 1.38 / (0.75 + 0.63))), beta = 4.8 / (1 + 750 * es) * 51 / (39 + sxe);
    w.add({ id: 'beta', label: 'Shear factor of a section without stirrups', sym: '\\beta', eq: '\\frac{4.8}{1 + 750\\epsilon_{s}}\\frac{51}{39 + s_{xe}}', sub: `\\frac{4.8}{1 + 750(${n(es, 5)})}\\frac{51}{39 + ${n(sxe, 1)}}`, value: beta, unit: '', d: 2, ref: `${A10} Art. 5.7.3.4.2`, note: `ε_s = (M_u/d_v + V_u)/(E_s A_s) with d_v = ${n(dv1, 1)} in; 3/4 in aggregate.` });
    const Vr1 = w.add({ id: 'Vr1', label: 'Factored shear resistance, footing alone', sym: '\\phi V_{c}', eq: '0.9(0.0316)\\beta\\lambda\\sqrt{f\'_{c}}b d_{v}', sub: `0.9(0.0316)(${n(beta, 2)})(1.0)\\sqrt{${n(fc, 1)}}(${n(bf, 0)})(${n(dv1, 1)})`, value: 0.9 * 0.0316 * beta * sq * bf * dv1, unit: 'kip', d: 1, ref: `${A10} Eq. 5.7.3.3-3` });
    out.v1 = { r: w.add({ id: 'v1', label: 'Shear, footing alone', sym: 'V_{u}/\\phi V_{c}', eq: '\\le 1.0', sub: '', value: V1 / Vr1, unit: '', d: 2, ok: V1 <= Vr1, ratio: true }), ok: V1 <= Vr1 };

    /* stage 2: full depth */
    const dB2 = h - d.cover - db(d.trS) - db(d.botS) / 2, dT2 = h - 2 - db(d.stS) - db(d.topS) / 2, jm = 6 * s;
    const Af = bf * tf, Aw = bw * (h - tf), yb = (Af * tf / 2 + Aw * (tf + (h - tf) / 2)) / (Af + Aw), I = bf * tf ** 3 / 12 + Af * (yb - tf / 2) ** 2 + bw * (h - tf) ** 3 / 12 + Aw * (tf + (h - tf) / 2 - yb) ** 2;
    out.f2b = flexure('c', 'full depth, at the girders (bottom bars)', u.bot, w2, AsB, bw, dB2, h, I / yb, jm);
    out.f2t = flexure('d', 'full depth, between the girders (diaphragm top bars)', u.top, w2, AsT, bf, dT2, h, I / (h - yb), jm);
    const V2 = w.add({ id: 'V2', label: 'Factored shear, full depth, at the girder', sym: 'V_{u}', eq: 'k_{v}w_{u2}', sub: `${n(u.V, 2)}(${n(w2, 2)})`, value: u.V * w2, unit: 'kip', d: 1 });
    const dv = Math.min(Math.max(0.9 * Math.min(dB2, dT2), 0.72 * h), jm), Av = d.stLegs * ab(d.stS);
    const Vc = 0.0316 * 2 * sq * bw * dv, Vs = Av * fy * dv / d.stSp, Vn = Math.min(Vc + Vs, 0.25 * fc * bw * dv);
    const Vr2 = w.add({ id: 'Vr2', label: 'Factored shear resistance, full depth, with the stirrups', sym: '\\phi V_{n}', eq: '0.9(0.0632\\sqrt{f\'_{c}}b_{v}d_{v} + A_{v}f_{y}d_{v}/s)', sub: `0.9(0.0632\\sqrt{${n(fc, 1)}}(${n(bw, 0)})(${n(dv, 1)}) + ${n(Av, 2)}(${n(fy, 0)})(${n(dv, 1)})/${n(d.stSp, 1)})`, value: 0.9 * Vn, unit: 'kip', d: 1, ref: `${A10} Arts. 5.7.3.3, 5.7.3.4.1`, note: 'd_v is limited to half the girder spacing, as for flexure.' });
    out.v2 = { r: w.add({ id: 'v2', label: 'Shear, full depth', sym: 'V_{u}/\\phi V_{n}', eq: '\\le 1.0', sub: '', value: V2 / Vr2, unit: '', d: 2, ok: V2 <= Vr2, ratio: true }), ok: V2 <= Vr2 };
    const AvM = 0.0316 * sq * bw * d.stSp / fy, sM = Math.min(0.8 * dv, 24);
    const need = V2 > 0.5 * 0.9 * Vc;
    w.add({ id: 'AvM', label: 'Minimum stirrup area at the spacing', sym: 'A_{v,min}', eq: '0.0316\\sqrt{f\'_{c}}\\frac{b_{v}s}{f_{y}}', sub: `0.0316\\sqrt{${n(fc, 1)}}\\frac{${n(bw, 0)}(${n(d.stSp, 1)})}{${n(fy, 0)}}`, value: AvM, unit: 'in^{2}', d: 2, ref: `${A10} Eq. 5.7.2.5-1` });
    out.avm = { r: AvM / Av, ok: Av >= AvM && d.stSp <= sM, sM, need };
    w.add({ id: 'avs', label: `Stirrups ${d.stLegs} legs #${d.stS} at ${n(d.stSp, 0)} in: area against the minimum, spacing at most ${n(sM, 1)} in`, sym: 'A_{v}', eq: '\\ge A_{v,min}', sub: '', value: Av, unit: 'in^{2}', d: 2, ok: out.avm.ok, ref: `${A10} Arts. 5.7.2.5, 5.7.2.6` });
    /* the joint between the footing and the diaphragm */
    const vui = w.add({ id: 'vui', label: 'Factored interface shear stress on the joint between the footing and the diaphragm', sym: 'v_{ui}', eq: '\\frac{V_{u}}{b_{v}d_{v}}', sub: `\\frac{${n(V2, 1)}}{${n(bw, 0)}(${n(dv, 1)})}`, value: V2 / (bw * dv), unit: 'ksi', d: 3, ref: `${A10} Eq. 5.7.4.5-1` });
    const rho = Av / (bw * d.stSp), vni = Math.min(0.24 + rho * fy, 0.25 * fc, 1.5);
    const vri = w.add({ id: 'vri', label: 'Factored interface shear resistance, joint roughened to 1/4 in', sym: '\\phi v_{ni}', eq: '0.9(c + \\mu\\frac{A_{vf}f_{y}}{b_{v}s})', sub: `0.9(0.24 + 1.0\\frac{${n(Av, 2)}(${n(fy, 0)})}{${n(bw, 0)}(${n(d.stSp, 1)})})`, value: 0.9 * vni, unit: 'ksi', d: 3, ref: `${A10} Arts. 5.7.4.3, 5.7.4.4`, note: 'The stirrups cross the joint and are anchored in the footing.' });
    out.vi = { r: w.add({ id: 'vi', label: 'Interface shear at the joint', sym: 'v_{ui}/\\phi v_{ni}', eq: '\\le 1.0', sub: '', value: vui / vri, unit: '', d: 2, ok: vui <= vri, ratio: true }), ok: vui <= vri };

    /* the footing across the bed: the longer projection beyond the diaphragm */
    const pf = Math.max(d.off, d.b - d.off - d.w, 0), dt = tf - d.cover - db(d.trS) / 2, Ast = ab(d.trS) * 12 / d.trSp;
    const Mt = w.add({ id: 'Mt', label: 'Factored moment of the footing projection beyond the diaphragm, per foot', sym: 'M_{u}', eq: '\\frac{V_{applied,f}c^{2}}{2}', sub: `\\frac{${n(R.qu, 3)}(${n(pf, 2)})^{2}}{2}`, value: R.qu * pf * pf / 2, unit: 'kip-ft/ft', d: 2 });
    const ft = flex(Ast, fy, fc, 12, dt, tf), Mmt = Math.min(1.6 * 0.67 * 0.24 * sq * 12 * tf * tf / 6 / 12, 1.33 * Mt), nt = Math.max(Mt, Mmt);
    w.add({ id: 'Mrt', label: `Factored resistance of the transverse bars #${d.trS} at ${n(d.trSp, 0)} in`, sym: 'M_{r}', eq: '\\phi A_{s}f_{y}(d - a/2)', sub: `${n(ft.phi, 2)}(${n(Ast, 3)})(${n(fy, 0)})(${n(dt, 2)} - ${n(ft.a, 2)}/2)/12`, value: ft.Mr, unit: 'kip-ft/ft', d: 1, ref: `${A10} Arts. 5.6.3.2, 5.6.3.3` });
    out.tr = { r: w.add({ id: 'tr', label: 'Flexure of the footing projection, with 1.33M_u or the cracking moment as the minimum', sym: '\\max(M_{u}, M_{min})/M_{r}', eq: '\\le 1.0', sub: '', value: nt / ft.Mr, unit: '', d: 2, ok: ft.Mr >= nt, ratio: true }), ok: ft.Mr >= nt };

    /* crack control of the bottom bars, and shrinkage and temperature */
    const jd2 = out.f2b.f.jd, fss = Math.min(0.6 * fy, u.bot * ws * 12 / (AsB * jd2)), dc = d.cover + db(d.trS) + db(d.botS) / 2, bs = 1 + dc / (0.7 * (h - dc)), sB = (bf - 2 * d.cover - 2 * db(d.stS) - db(d.botS)) / Math.max(1, d.botN - 1);
    const sMax = w.add({ id: 'sm', label: 'Largest bar spacing for crack control, bottom bars', sym: 's_{max}', eq: '\\frac{700\\gamma_{e}}{\\beta_{s}f_{ss}} - 2d_{c}', sub: `\\frac{700(0.75)}{${n(bs, 2)}(${n(fss, 1)})} - 2(${n(dc, 2)})`, value: fss > 0 ? 700 * 0.75 / (bs * fss) - 2 * dc : 99, unit: 'in', d: 1, ref: `${A10} Eq. 5.6.7-1`, note: 'Class 2 exposure, for concrete in contact with the approach fill.' });
    out.cr = { r: w.add({ id: 'cr', label: 'Spacing of the bottom bars', sym: 's/s_{max}', eq: '\\le 1.0', sub: `${n(sB, 1)}/${n(sMax, 1)}`, value: sB / sMax, unit: '', d: 2, ok: sB <= sMax && sMax > 0, ratio: true }), ok: sB <= sMax && sMax > 0, sB };
    const hh = h - tf, Ash = Math.min(0.6, Math.max(0.11, 1.3 * bw * hh / (2 * (bw + hh) * fy)));
    w.add({ id: 'Ash', label: 'Shrinkage and temperature steel, each face of the diaphragm, each way', sym: 'A_{s,sh}', eq: '0.11 \\le \\frac{1.30bh}{2(b + h)f_{y}} \\le 0.60', sub: `\\frac{1.30(${n(bw, 0)})(${n(hh, 1)})}{2(${n(bw, 0)} + ${n(hh, 1)})(${n(fy, 0)})}`, value: Ash, unit: 'in^{2}/ft', d: 3, ref: `${A10} Eq. 5.10.6-1` });
    const dl = dB2, Ask = dl > 36 ? 0.012 * (dl - 30) : 0; if (Ask) w.add({ id: 'Ask', label: 'Skin steel on each side face near the tension face', sym: 'A_{sk}', eq: '0.012(d_{\\ell} - 30)', sub: `0.012(${n(dl, 1)} - 30)`, value: Ask, unit: 'in^{2}/ft', d: 3, ref: `${A10} Eq. 5.6.7-3`, note: 'Needed over d/2 from the tension face, both faces.' });
    const Asf = ab(d.sfS) * 12 / d.sfSp, nSf = Math.max(Ash, Ask); out.sf = { r: w.add({ id: 'sf', label: `Side face bars #${d.sfS} at ${n(d.sfSp, 0)} in, area needed / provided`, sym: 'A_{s,req}/A_{s}', eq: '\\le 1.0', sub: `${n(nSf, 3)}/${n(Asf, 3)}`, value: nSf / Asf, unit: '', d: 2, ok: Asf >= nSf, ratio: true }), ok: Asf >= nSf };

    /* temperature movement of the bridge */
    const T = P.therm; out.dT = w.add({ id: 'dT', label: 'Temperature movement range at each end of the bridge, for information', sym: '\\Delta_{T}/2', eq: '\\frac{\\alpha L(T_{max} - T_{min})}{2}', sub: `\\frac{${n(T.alpha, 1)} \\times 10^{-6}(${n(b.span, 1)})(12)(${n(T.tmax, 0)} - ${n(T.tmin, 0)})}{2}`, value: T.alpha * 1e-6 * b.span * 12 * (T.tmax - T.tmin) / 2, unit: 'in', d: 2, ref: `${A10} Eq. 3.12.2.3-1`, note: 'The bridge has no expansion joint: the strip moves with the superstructure on the bed and against the wrapped approach. No force from this movement is put in the design, as in the guide.' });
    Object.assign(out, { w1, w2, ws, AsB, AsF, AsT, dBot, dB2, dv, Av, steps: w.steps });
    return out;
  }
  window.GRSDiaphragm = { design, unit, flex, AB, DB };
})();
