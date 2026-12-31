/* apps/mse-wall/engine/internal.js — internal stability of an MSE wall, layer by layer: tension, rupture, pullout, connection, strain
   (window.MSEInternal). No DOM. Created 2026-12-31. FHWA-HIF-24-002 (GEC 11, Aug. 2023) §§3.4, 3.5, 4.4.9; resistance factors of AASHTO LRFD
   10th Ed. Table 11.5.7-1. Methods: Coherent Gravity 'cgm' and Simplified 'sm' for steel; Stiffness 'ssm' and Simplified 'sm' for geosynthetics.
     types(P) -> [{ b, Rel, … }] the strength of one element of each type, with its steps (ty<k>.*)
     internal(R) -> { m, ext, phi: {…}, T: types, layers: [{ i, z, Sv, n, ty, Rc, Le, rup, po, con, eps, steps }], gov, checks, steps }
     tension(R, I, l, f, o) the layer tension with the factors f (used by engine/extreme.js too)
   Units kip, ft, ksf, per foot of wall. */
(function () {
  'use strict';
  const S = () => window.SharedSteps, n = (x, d) => S().n(x, d), LD = () => window.MSELoads, M = () => window.MSEModel, { min, max, PI, sqrt } = Math;
  const PA = 2.11, HREF = 20, CH = 0.32, D0 = 0.12;                    // Stiffness Method: atmospheric pressure (ksf), reference height (ft), C_h, D_tmax at the top
  const KR = { strip: [1.7, 1.2], twowire: [1.7, 1.2], grid: [2.5, 1.2], sheet: [1, 1], geostrip: [1, 1] };   // Simplified Method, GEC 11 Fig. 65
  const ramp = (a, b, z) => (z >= 20 ? b : a - (a - b) * max(0, z) / 20), isExt = P => M().CLASS[P.rein.cls].ext, method = P => (isExt(P) ? P.rein.geo : P.rein.steel), MN = { cgm: 'Coherent Gravity Method', sm: 'Simplified Method', ssm: 'Stiffness Method' };
  /* resistance factors: static and with earthquake or impact; null inputs take these */
  function phis(P) {
    const c = P.crit, cls = P.rein.cls, m = method(P), rigid = P.face.type !== 'wire', x = isExt(P), t = x ? (m === 'sm' ? 0.9 : cls === 'geostrip' ? 0.55 : 0.8) : cls === 'grid' && rigid ? 0.65 : 0.75, tx = !x && cls === 'grid' && rigid ? 0.85 : 1, p = x ? (m === 'sm' ? 0.9 : 0.7) : 0.9;
    return { t: c.phiT == null ? t : c.phiT, tx: c.phiTx == null ? tx : c.phiTx, p: c.phiP == null ? p : c.phiP, px: c.phiPx, t0: t, tx0: tx, p0: p };
  }

  /* ---------- the strength of one element of each type ---------- */
  function types(P) {
    const cls = P.rein.cls, { G11, A10 } = LD(), hi = P.rein.fill === 'high', life = P.rein.life, ze = P.rein.zinc, z2 = hi ? 0.08 : 0.16, zs = hi ? 0.35 : 0.47, out = [];
    P.rein.types.forEach((q, k) => {
      const w = S().work('ty' + k), t = { k, name: q.name, b: q.b, q };
      if (!isExt(P)) {
        const y0 = max(0, ze - 2 * 0.58), yz = ze <= 0 ? 0 : ze < 1.16 ? ze / 0.58 : 2 + y0 / z2; w.add({ id: 'Cz', label: 'Life of the zinc', sym: 'C', eq: '2 + \\frac{z_{i} - 2(0.58)}{r_{z}}', sub: `2 + \\frac{${n(ze, 2)} - 2(0.58)}{${n(z2, 2)}}`, value: yz, unit: 'years', d: 1, ref: `${G11} Table 10${hi ? ' and §3.5.1.2 (higher-quality fill)' : ''}`, note: 'Zinc is lost at 0.58 mil a year on each side for two years, then more slowly.' });
        t.Er = w.add({ id: 'Er', label: `Steel lost on both sides in ${n(life, 0)} years`, sym: 'E_{r}', eq: '\\frac{2r_{s}(t_{d} - C)}{1000}', sub: `\\frac{2(${n(zs, 2)})(${n(life, 0)} - ${n(yz, 1)})}{1000}`, value: 2 * zs * max(0, life - yz) / 1000, unit: 'in', d: 4, ref: `${G11} Eq. 9, Table 10` });
        if (cls === 'strip') t.Ac = w.add({ id: 'Ac', label: 'Area of one strip at the end of the design life', sym: 'A_{c}', eq: 'b(t - E_{r})', sub: `${n(q.b, 3)}(${n(q.t, 4)} - ${n(t.Er, 4)})`, value: max(0, q.b * (q.t - t.Er)), unit: 'in^{2}', d: 3, ref: `${G11} §3.5.1.4` });
        else { const D = max(0, q.D - t.Er); t.Ac = w.add({ id: 'Ac', label: `Area of the ${n(q.nL, 0)} longitudinal wires at the end of the design life`, sym: 'A_{c}', eq: 'n_{L}\\frac{\\pi(D - E_{r})^{2}}{4}', sub: `${n(q.nL, 0)}\\frac{\\pi(${n(q.D, 3)} - ${n(t.Er, 4)})^{2}}{4}`, value: q.nL * PI * D * D / 4, unit: 'in^{2}', d: 3, ref: `${G11} §3.5.1.4` }); }
        t.R = w.add({ id: 'R', label: 'Long-term nominal strength of one element', sym: 'P_{tal}', eq: 'F_{y}A_{c}', sub: `${n(q.Fy, 0)}(${n(t.Ac, 3)})`, value: q.Fy * t.Ac, unit: 'kip', ref: `${G11} §3.5.1.4; ${A10} Art. 11.10.6.4.3a` });
      } else {
        t.RF = w.add({ id: 'RF', label: 'Reduction factor: installation damage, creep, durability', sym: 'RF', eq: 'RF_{ID}RF_{CR}RF_{D}', sub: `${n(q.RFid, 2)}(${n(q.RFcr, 2)})(${n(q.RFd, 2)})`, value: q.RFid * q.RFcr * q.RFd, unit: '', d: 3, ref: `${G11} §3.5.2; ${A10} Art. 11.10.6.4.3b` });
        t.Tal = w.add({ id: 'Tal', label: 'Long-term nominal strength, per foot of its width', sym: 'T_{al}', eq: '\\frac{T_{ult}}{RF}', sub: `\\frac{${n(q.Tult, 2)}}{${n(t.RF, 3)}}`, value: q.Tult / t.RF, unit: 'kip/ft', ref: `${G11} §3.5.2` });
        t.R = w.add({ id: 'R', label: 'Long-term nominal strength of one element', sym: 'P_{tal}', eq: '\\frac{b}{12}T_{al}', sub: `\\frac{${n(q.b, 2)}}{12}(${n(t.Tal, 2)})`, value: q.b / 12 * t.Tal, unit: 'kip', ref: `${G11} §3.5.2` });
      }
      t.steps = w.steps; out.push(t);
    }); return out;
  }

  /* pullout friction factor at the depth z1 (from the top of the mechanical height for steel) */
  function fstar(P, q) {
    const cls = P.rein.cls, r = P.soil.r, tp = LD().tan(r.phi), Cu = r.Cu; let a, b, how, ref;
    if (cls === 'strip' || cls === 'twowire') { a = min(2, 1.2 + Math.log10(Cu == null ? 4 : Cu)); b = tp; how = `1.2 + \\text{log}\\,C_{u} \\le 2.0`; ref = Cu == null ? 'C_u is not entered, so 1.8 is used at the top' : ''; }
    else if (cls === 'grid') { a = 20 * q.Dt / q.St; b = 10 * q.Dt / q.St; how = '20t/S_{t}'; }
    else { a = b = q.Ci * tp; how = 'C_{i}\\tan\\,\\phi_{r}'; }
    if (P.rein.F0 != null) a = P.rein.F0; if (P.rein.F20 != null) b = P.rein.F20; return { a, b, how, note: ref, test: P.rein.F0 != null || P.rein.F20 != null };
  }

  /* the wall as a whole: the failure surface, the stiffness factors */
  function whole(R) {
    const P = R.P, { G11, A10, tan } = LD(), H = R.H, L = R.L, x = isExt(P), m = method(P), I = { m, ext: x, MN: MN[m], phi: phis(P), T: types(P) }, w = S().work('in');
    I.Ka = w.add({ id: 'Ka', label: 'Active coefficient of the reinforced fill (Rankine)', sym: 'K_{a}', eq: '\\tan^{2}(45^{\\circ} - \\frac{\\phi_{r}}{2})', sub: `\\tan^{2}(45^{\\circ} - \\frac{${n(R.pr, 1)}^{\\circ}}{2})`, value: R.Kar, unit: '', d: 3, ref: `${G11} Eq. 73` });
    if (!x) {
      const up = R.kind === 'level' ? 0 : min(R.Sc, R.tb * 0.3 * H / (1 - 0.3 * R.tb)); I.H1 = w.add({ id: 'H1', label: 'Mechanical height, to where the failure surface meets the ground', sym: 'H_{1}', eq: R.kind === 'level' ? 'H' : 'H + \\frac{\\tan\\,\\beta(0.3H)}{1 - 0.3\\,\\tan\\,\\beta}', sub: R.kind === 'level' ? n(H, 2) : `${n(H, 2)} + \\frac{${n(R.tb, 3)}(0.3)(${n(H, 2)})}{1 - 0.3(${n(R.tb, 3)})}`, value: H + up, unit: 'ft', ref: `${G11} Eq. 61`, note: R.kind === 'broken' && up >= R.Sc - 1e-9 ? 'Not above the crest of the slope.' : '' });
      I.S1 = I.H1 - H; I.La = z => (z + I.S1 <= I.H1 / 2 ? 0.3 * I.H1 : (H - z) * 0.6);
      if (m === 'cgm') I.Ko = w.add({ id: 'Ko', label: 'At-rest coefficient of the reinforced fill', sym: 'K_{o}', eq: '1 - \\text{sin}\\,\\phi_{r}', sub: `1 - \\text{sin}\\,${n(R.pr, 1)}^{\\circ}`, value: 1 - LD().sin(R.pr), unit: '', d: 3, ref: `${G11} Eq. 72` });
    } else { I.S1 = 0; I.H1 = H; I.psi = w.add({ id: 'psi', label: 'Angle of the failure surface from horizontal (Rankine)', sym: '\\psi', eq: '45^{\\circ} + \\frac{\\phi_{r}}{2}', sub: `45^{\\circ} + \\frac{${n(R.pr, 1)}^{\\circ}}{2}`, value: 45 + R.pr / 2, unit: '°', d: 1, ref: `${G11} Eq. 62` }); I.La = z => (H - z) / tan(I.psi); }
    if (m !== 'cgm') { I.Sav = R.avg(0, 0.7 * H); if (R.kind !== 'level') w.add({ id: 'Sav', label: 'Average height of the slope over a width of 0.7H', sym: 'S_{avg}', eq: R.kind === 'infinite' || R.Xs >= 0.7 * H ? '\\frac{1}{2}(0.7H)\\tan\\,\\beta' : '\\text{average of min}(x\\,\\tan\\,\\beta, S_{c})', sub: R.kind === 'infinite' || R.Xs >= 0.7 * H ? `\\frac{1}{2}(0.7)(${n(H, 2)})(${n(R.tb, 3)})` : '', value: I.Sav, unit: 'ft', ref: `${G11} Eq. 79; ${A10} Art. 11.10.6.2.1` }); }
    /* the layers: tributary spacing, from the middle to the middle of the neighbours */
    const Y = P.layers, wm = P.face.wp; I.w = wm;
    I.layers = Y.map((y, i) => { const a = i ? (Y[i - 1].z + y.z) / 2 : 0, b = i < Y.length - 1 ? (y.z + Y[i + 1].z) / 2 : H, t = I.T[y.k], La = I.La(y.z); return { i, z: y.z, n: y.n, k: y.k, t, a, b, Sv: b - a, Rc: y.n * t.b / 12 / wm, La, Le: L - La }; });
    if (m === 'ssm') {
      const J = l => l.t.q.J * l.Rc; I.layers.forEach(l => { l.J = J(l); }); const sJ = I.layers.reduce((a, l) => a + l.J, 0);
      I.Sg = w.add({ id: 'Sg', label: 'Global stiffness of the reinforcement', sym: 'S_{global}', eq: '\\frac{\\sum J_{2\\%}R_{c}}{H}'.replace('\\%', ''), sub: `\\frac{${n(sJ, 1)}}{${n(H, 2)}}`, value: sJ / H, unit: 'ksf', ref: `${G11} Eq. 100` });
      I.Fg = w.add({ id: 'Fg', label: 'Global stiffness factor', sym: '\\Phi_{g}', eq: '0.16(\\frac{S_{global}}{p_{a}})^{0.26}', sub: `0.16(\\frac{${n(I.Sg, 2)}}{${n(PA, 2)}})^{0.26}`, value: 0.16 * (I.Sg / PA) ** 0.26, unit: '', d: 3, ref: `${G11} Eq. 98` });
      I.zb = w.add({ id: 'zb', label: 'Depth where the tension reaches its largest value', sym: 'z_{b}', eq: '0.32H^{1.2}', sub: `0.32(${n(H, 2)})^{1.2}`, value: CH * H ** 1.2, unit: 'ft', ref: `${G11} Eq. 93` }); I.Ffs = P.face.Phi; I.D = z => min(1, D0 + z / I.zb * (1 - D0));
    }
    I.steps = w.steps; return I;
  }

  /* the tension of layer l (kip/ft). f: { EV, EH (vertical part of the earth pressure), LS, ES }; o.live false: no live load above the wall (pullout)
     add(id, …): collects the steps when o.w is given */
  function tension(R, I, l, f, o) {
    o = o || {}; const P = R.P, { G11, A10, tan } = LD(), z = l.z, w = o.w, p = o.p || '', add = q => (w ? w.add(Object.assign({}, q, { id: p + q.id })) : q.value), live = o.live !== false, r = {}, x20 = z + I.S1;
    if (I.m === 'cgm') {
      const F = LD().forces(R, z, { live }), a = LD().sum(R, F, { EV: 1, EH: 1, ESv: 1, ESh: 1, LS: 1, LSo: 1 }), get = id => (F.find(q => q.id === id) || { F: 0 }).F, V13 = get('V1') + get('V3'), VD = get('VD') + get('FDV'), VL = live ? get('V2') + get('F2V') : 0;
      r.e = add({ id: 'e', label: 'Eccentricity of the block above this layer, no load factors, not less than zero', sym: 'e', eq: '\\frac{L}{2} - \\frac{\\sum M_{r} - \\sum M_{o}}{\\sum V}', sub: `\\frac{${n(R.L, 2)}}{2} - \\frac{${n(a.Mr, 1)} - ${n(a.Mo, 1)}}{${n(a.V, 2)}}`, value: max(0, a.e), unit: 'ft', ref: `${G11} Eqs. 67-70` });
      const V = f.EV * V13 + f.EH * get('F1V') + f.ES * VD + f.LS * VL; r.sv = add({ id: 'sv', label: 'Factored vertical stress at this layer', sym: '\\sigma_{V}', eq: `\\frac{\\gamma_{EV}(V_{1} + V_{3}) + \\gamma_{EH}F_{1V}${VD > 0 ? ' + \\gamma_{ES}V_{D}' : ''}${VL > 0 ? ' + \\gamma_{LS}(V_{2} + F_{2V})' : ''}}{L - 2e}`, sub: `\\frac{${n(f.EV, 2)}(${n(V13, 2)}) + ${n(f.EH, 2)}(${n(get('F1V'), 2)})${VD > 0 ? ` + ${n(f.ES, 2)}(${n(VD, 2)})` : ''}${VL > 0 ? ` + ${n(f.LS, 2)}(${n(VL, 2)})` : ''}}{${n(R.L, 2)} - 2(${n(r.e, 2)})}`, value: V / (R.L - 2 * r.e), unit: 'ksf', ref: `${G11} Eq. 71` });
      r.K = add({ id: 'K', label: 'Lateral coefficient at this layer', sym: 'K', eq: x20 < 20 ? 'K_{o} - \\frac{K_{o} - K_{a}}{20}(z + S_{1})' : 'K_{a}', sub: x20 < 20 ? `${n(I.Ko, 3)} - \\frac{${n(I.Ko, 3)} - ${n(I.Ka, 3)}}{20}(${n(z, 2)} + ${n(I.S1, 2)})` : n(I.Ka, 3), value: ramp(I.Ko, I.Ka, x20), unit: '', d: 3, ref: `${G11} Eqs. 74, 75` });
    } else if (I.m === 'sm') {
      const q = live && R.inside ? R.q : 0, sp = R.ges * I.Sav, fl = o.fLS == null ? f.EV : o.fLS; r.sv = add({ id: 'sv', label: 'Factored vertical stress at this layer', sym: '\\sigma_{V}', eq: `\\gamma_{EV}(\\gamma_{r}z${sp > 0 ? ' + \\gamma_{es}S_{avg}' : ''}${q > 0 && o.fLS == null ? ' + q' : ''})${q > 0 && o.fLS != null ? ' + \\gamma_{LS}q' : ''}${R.qD > 0 ? ' + \\gamma_{ES}q_{D}' : ''}`, sub: `${n(f.EV, 2)}(${n(R.gr, 3)}(${n(z, 2)})${sp > 0 ? ` + ${n(R.ges, 3)}(${n(I.Sav, 2)})` : ''}${q > 0 && o.fLS == null ? ` + ${n(q, 3)}` : ''})${q > 0 && o.fLS != null ? ` + ${n(fl, 2)}(${n(q, 3)})` : ''}${R.qD > 0 ? ` + ${n(f.ES, 2)}(${n(R.qD, 3)})` : ''}`, value: f.EV * (R.gr * z + sp) + fl * q + f.ES * R.qD, unit: 'ksf', ref: `${G11} Eq. 86` });
      const [a, b] = KR[P.rein.cls], kr = ramp(a, b, z); r.K = add({ id: 'K', label: 'Lateral coefficient at this layer', sym: 'K', eq: '(K_{r}/K_{a})K_{a}', sub: `${n(kr, 3)}(${n(I.Ka, 3)})`, value: kr * I.Ka, unit: '', d: 3, ref: `${G11} Eqs. 84, 85, Fig. 65`, note: a === b ? '' : `K_r/K_a goes from ${n(a, 1)} at the top to ${n(b, 1)} at 20 ft and below.` });
    } else {
      const D = I.D(z), Sl = l.J / l.Sv, Fl = sqrt(Sl / I.Sg), ph = I.Fg * Fl * I.Ffs, q = live && R.inside ? R.q : 0; add({ id: 'D', label: 'Share of the largest tension at this depth', sym: 'D_{tmax}', eq: z < I.zb ? '0.12 + \\frac{z}{z_{b}}(1 - 0.12)' : '1.0', sub: z < I.zb ? `0.12 + \\frac{${n(z, 2)}}{${n(I.zb, 2)}}(0.88)` : '', value: D, unit: '', ref: `${G11} Eqs. 91, 92` });
      add({ id: 'Fl', label: 'Local stiffness factor', sym: '\\Phi_{local}', eq: '(\\frac{JR_{c}/S_{v}}{S_{global}})^{0.5}', sub: `(\\frac{${n(l.J, 2)}/${n(l.Sv, 2)}}{${n(I.Sg, 2)}})^{0.5}`, value: Fl, unit: '', ref: `${G11} Eqs. 99, 101` });
      r.Phi = add({ id: 'Ph', label: 'Influence factor', sym: '\\Phi', eq: '\\Phi_{fs}\\Phi_{g}\\Phi_{local}', sub: `${n(I.Ffs, 2)}(${n(I.Fg, 3)})(${n(Fl, 3)})`, value: ph, unit: '', d: 3, ref: `${G11} Eq. 95` });
      r.sv = add({ id: 'sv', label: 'Factored vertical stress, as distributed by the method', sym: '\\sigma', eq: `\\gamma_{EV}H\\gamma_{r}D_{tmax}${I.Sav > 0 ? ' + \\gamma_{EV}\\gamma_{es}\\frac{20}{H}S_{avg}' : ''}${q > 0 ? ' + \\gamma_{LS}q' : ''}${R.qD > 0 ? ' + \\gamma_{ES}q_{D}' : ''}`, sub: `${n(f.EV, 2)}(${n(R.H, 2)})(${n(R.gr, 3)})(${n(D, 2)})${I.Sav > 0 ? ` + ${n(f.EV, 2)}(${n(R.ges, 3)})(\\frac{20}{${n(R.H, 2)}})(${n(I.Sav, 2)})` : ''}${q > 0 ? ` + ${n(f.LS, 2)}(${n(q, 3)})` : ''}${R.qD > 0 ? ` + ${n(f.ES, 2)}(${n(R.qD, 3)})` : ''}`, value: f.EV * R.H * R.gr * D + f.EV * R.ges * HREF / R.H * I.Sav + f.LS * q + f.ES * R.qD, unit: 'ksf', ref: `${G11} Eq. 94` }); r.K = I.Ka * ph;
    }
    r.T = add({ id: 'T', label: o.lab || 'Factored tension', sym: 'T_{MAX}', eq: I.m === 'ssm' ? 'S_{v}\\sigma K_{a}\\Phi' : 'K\\sigma_{V}S_{v}', sub: I.m === 'ssm' ? `${n(l.Sv, 2)}(${n(r.sv, 3)})(${n(I.Ka, 3)})(${n(r.Phi, 3)})` : `${n(r.K, 3)}(${n(r.sv, 2)})(${n(l.Sv, 2)})`, value: r.K * r.sv * l.Sv, unit: 'kip/ft', ref: I.m === 'ssm' ? `${G11} Eq. 94` : `${G11} Eq. ${I.m === 'cgm' ? 78 : 88}` }); return r;
  }

  /* the pullout resistance over the length Le with the soil of the slope above it; o.q: added stress (ksf); o.k: reduction of F* */
  function pull(R, I, l, Le, phi, o) {
    o = o || {}; const P = R.P, { G11, A10 } = LD(), q = l.t.q, F = fstar(P, q), zf = l.z + I.S1, w = o.w, p = o.p || '', add = s => (w ? w.add(Object.assign({}, s, { id: p + s.id })) : s.value), k = o.k || 1, al = I.ext ? q.al : 1, Lp = max(0, Le);
    const lin = Math.abs(F.a - F.b) > 1e-9, Fs = add({ id: 'F', label: 'Pullout friction factor', sym: 'F^{*}', eq: lin && zf < 20 ? 'F_{0} - \\frac{F_{0} - F_{20}}{20}(z + S_{1})' : F.test ? 'F_{20}' : I.ext ? 'C_{i}\\tan\\,\\phi_{r}' : 'F_{20}', sub: lin && zf < 20 ? `${n(F.a, 3)} - \\frac{${n(F.a, 3)} - ${n(F.b, 3)}}{20}(${n(zf, 2)})` : I.ext && !F.test ? `${n(q.Ci, 2)}\\tan\\,${n(R.pr, 1)}^{\\circ}` : n(F.b, 3), value: ramp(F.a, F.b, zf), unit: '', d: 3, ref: F.test ? 'Entered from pullout tests' : `${G11} Table 8`, note: F.note });
    const sl = R.kind === 'level' ? 0 : R.avg(R.L - Lp, R.L), sv = add({ id: 'ps', label: 'Vertical stress over the resisting length, no load factors, no live load', sym: '\\sigma_{v}', eq: `\\gamma_{r}z${sl > 0 ? ' + \\gamma_{es}S_{e}' : ''}${o.q ? ' + q' : ''}`, sub: `${n(R.gr, 3)}(${n(l.z, 2)})${sl > 0 ? ` + ${n(R.ges, 3)}(${n(sl, 2)})` : ''}${o.q ? ` + ${n(o.q, 3)}` : ''}`, value: R.gr * l.z + R.ges * sl + (o.q || 0), unit: 'ksf', d: 3, ref: `${G11} Eq. 116`, note: sl > 0 ? 'S_e is the average height of the slope over the resisting length.' : '' });
    const Pr = add({ id: 'Pr', label: 'Factored pullout resistance', sym: 'P_{r}', eq: `\\phi_{po}C${k < 1 ? `(${n(k, 1)})` : ''}F^{*}${I.ext ? '\\alpha' : ''}\\sigma_{v}R_{c}L_{e}`, sub: `${n(phi, 2)}(2)${k < 1 ? `(${n(k, 1)})` : ''}(${n(Fs, 3)})${I.ext ? `(${n(al, 2)})` : ''}(${n(sv, 3)})(${n(l.Rc, 3)})(${n(Lp, 2)})`, value: phi * 2 * k * Fs * al * sv * l.Rc * Lp, unit: 'kip/ft', ref: `${G11} Eq. 116${I.ext ? `; ${A10} Table 11.10.6.3.2-1 (α)` : ''}` }); return { F: Fs, sv, Pr };
  }

  /* the connection at the face: a block connection from its tests, or one connector as entered */
  function connection(P, I, l) {
    const c = P.conn, blk = I.ext && /block|large/.test(P.face.type), { G11, A10, tan } = LD(), fc = P.face; if (!blk) return { mode: 'one', Rn: c.Rn }; if (c.a == null || c.lam == null) return { mode: 'block', Rn: null };
    const b = P.geom.batter, Hh = b > 8 ? fc.Wu / 12 / tan(b) : Infinity, N = fc.gu / 1000 * fc.Wu / 12 * min(l.z, Hh), Tc = min(c.a + N * tan(c.lam), c.Tmax == null ? Infinity : c.Tmax), q = l.t.q, cr = c.RFcr == null ? q.RFcr : c.RFcr; return { mode: 'block', N, Tc, Hh, cr, Tac: Tc / (cr * q.RFd), Rn: Tc / (cr * q.RFd) * q.b / 12 };
  }

  function internal(R) {
    const P = R.P, { G11, A10 } = LD(), I = whole(R), ph = I.phi, c = P.crit, checks = [], wm = I.w, fR = { EV: c.EV, EH: c.EHv, LS: c.LS, ES: c.ES }, epsL = c.eps != null ? c.eps : P.face.type === 'wire' ? 2.5 : 2;
    I.fR = fR; I.epsL = epsL;
    I.layers.forEach(l => {
      const w = S().work('l' + (l.i + 1)), u = M().CLASS[P.rein.cls].one; l.w = w; w.add({ id: 'Sv', label: 'Height of face this layer holds', sym: 'S_{v}', eq: l.i === 0 ? '\\frac{z_{1} + z_{2}}{2}' : l.i === I.layers.length - 1 ? 'H - \\frac{z_{i-1} + z_{i}}{2}' : '\\frac{z_{i+1} - z_{i-1}}{2}', sub: `${n(l.b, 3)} - ${n(l.a, 3)}`, value: l.Sv, unit: 'ft', ref: `${G11} §4.4.9.3` });
      w.add({ id: 'Rc', label: `Coverage: ${l.n} ${u}${l.n > 1 ? 's' : ''} ${n(l.t.b, 2)} in wide in ${n(wm, 2)} ft of wall`, sym: 'R_{c}', eq: '\\frac{nb}{w}', sub: `\\frac{${l.n}(${n(l.t.b, 2)})}{12(${n(wm, 2)})}`, value: l.Rc, unit: '', d: 3, ref: `${G11} Eq. 10` });
      const A = tension(R, I, l, fR, { w, p: 'r', lab: 'Factored tension for rupture, live load included' }); l.Tr = A.T; l.K = A.K; l.e = A.e; l.sv = A.sv; l.sh = l.Tr / l.Sv;
      l.Rr = w.add({ id: 'rR', label: 'Factored tensile resistance', sym: 'T_{r}', eq: '\\phi_{t}\\frac{nP_{tal}}{w}', sub: `${n(ph.t, 2)}\\frac{${l.n}(${n(l.t.R, 2)})}{${n(wm, 2)}}`, value: ph.t * l.n * l.t.R / wm, unit: 'kip/ft', ref: `${G11} Eq. 114, Table 22; ${A10} Table 11.5.7-1` });
      l.rup = w.add({ id: 'rup', label: 'Rupture, demand / capacity', sym: 'T_{MAX}/T_{r}', eq: '', sub: `\\frac{${n(l.Tr, 2)}}{${n(l.Rr, 2)}}`, value: l.Rr > 0 ? l.Tr / l.Rr : Infinity, unit: '', ok: l.Tr <= l.Rr * (1 + 1e-9), ratio: true, ref: '' });
      const B = tension(R, I, l, fR, { w, p: 'p', live: false, lab: 'Factored tension for pullout, no live load on the reinforced soil' }); l.Tp = B.T;
      w.add({ id: 'Le', label: 'Length behind the failure surface', sym: 'L_{e}', eq: I.ext ? 'L - \\frac{H - z}{\\tan\\,\\psi}' : l.z + I.S1 <= I.H1 / 2 ? 'L - 0.3H_{1}' : 'L - 0.6(H - z)', sub: I.ext ? `${n(R.L, 2)} - \\frac{${n(R.H, 2)} - ${n(l.z, 2)}}{\\tan\\,${n(I.psi, 1)}^{\\circ}}` : l.z + I.S1 <= I.H1 / 2 ? `${n(R.L, 2)} - 0.3(${n(I.H1, 2)})` : `${n(R.L, 2)} - 0.6(${n(R.H, 2)} - ${n(l.z, 2)})`, value: l.Le, unit: 'ft', ref: `${G11} §4.4.9.2, Figs. 53, 54`, note: l.Le < 3 ? 'Less than 3 ft, the least length allowed (AASHTO LRFD Art. 11.10.6.3.2).' : '' });
      const Q = pull(R, I, l, l.Le, ph.p, { w }); l.F = Q.F; l.svp = Q.sv; l.Pr = Q.Pr; l.po = w.add({ id: 'po', label: 'Pullout, demand / capacity', sym: 'T_{MAX}/P_{r}', eq: '', sub: `\\frac{${n(l.Tp, 2)}}{${n(l.Pr, 2)}}`, value: l.Pr > 0 ? l.Tp / l.Pr : Infinity, unit: '', ok: l.Tp <= l.Pr * (1 + 1e-9), ratio: true, ref: '' });
      const C = connection(P, I, l); l.C = C;
      if (C.Rn != null) {
        if (C.mode === 'block') { w.add({ id: 'cN', label: 'Weight of the blocks on this connection', sym: 'N', eq: `\\gamma_{u}W_{u}${C.Hh < l.z ? 'H_{h}' : 'z'}`, sub: `${n(P.face.gu / 1000, 3)}(${n(P.face.Wu / 12, 2)})(${n(min(l.z, C.Hh), 2)})`, value: C.N, unit: 'kip/ft', ref: `${G11} §4.4.9.8.2` }); w.add({ id: 'cT', label: 'Connection strength from the tests', sym: 'T_{conn}', eq: 'a_{cs} + N\\,\\tan\\,\\lambda_{cs}', sub: `${n(P.conn.a, 2)} + ${n(C.N, 2)}\\tan\\,${n(P.conn.lam, 1)}^{\\circ}`, value: C.Tc, unit: 'kip/ft', ref: 'ASTM D6638 tests, entered', note: P.conn.Tmax != null && C.Tc >= P.conn.Tmax - 1e-9 ? 'The largest value of the tests governs.' : '' }); w.add({ id: 'cA', label: 'Long-term connection strength, per foot of its width', sym: 'T_{alc}', eq: '\\frac{T_{conn}}{RF_{CR}RF_{D}}', sub: `\\frac{${n(C.Tc, 2)}}{${n(C.cr, 2)}(${n(l.t.q.RFd, 2)})}`, value: C.Tac, unit: 'kip/ft', ref: `${G11} Eqs. 119, 121` }); }
        l.Rcn = w.add({ id: 'cR', label: 'Factored resistance of the connections', sym: 'T_{rc}', eq: '\\phi_{t}\\frac{nR_{n}}{w}', sub: `${n(ph.t, 2)}\\frac{${l.n}(${n(C.Rn, 2)})}{${n(wm, 2)}}`, value: ph.t * l.n * C.Rn / wm, unit: 'kip/ft', ref: `${G11} §4.4.9.8` });
        l.con = w.add({ id: 'con', label: 'Connection, demand / capacity', sym: 'T_{MAX}/T_{rc}', eq: '', sub: `\\frac{${n(l.Tr, 2)}}{${n(l.Rcn, 2)}}`, value: l.Rcn > 0 ? l.Tr / l.Rcn : Infinity, unit: '', ok: l.Tr <= l.Rcn * (1 + 1e-9), ratio: true, ref: '', note: 'The connection takes the whole tension of the layer.' });
      }
      if (I.m === 'ssm') { const E = tension(R, I, l, { EV: c.EVsf, EH: 1, LS: c.LSsf, ES: c.LSsf }, { w, p: 's', lab: 'Tension for soil failure, Service I' }); l.eps = 100 * E.T / (c.phiSf * l.J); w.add({ id: 'eps', label: 'Strain of the reinforcement', sym: '\\varepsilon', eq: '\\frac{100T_{MAX,sf}}{\\phi_{sf}JR_{c}}', sub: `\\frac{100(${n(E.T, 3)})}{${n(c.phiSf, 2)}(${n(l.J, 2)})}`, value: l.eps, unit: 'percent', ref: `${G11} Eq. 106` }); l.str = w.add({ id: 'str', label: 'Strain, demand / limit', sym: '\\varepsilon/\\varepsilon_{max}', eq: '', sub: `\\frac{${n(l.eps, 2)}}{${n(epsL, 2)}}`, value: l.eps / epsL, unit: '', ok: l.eps <= epsL + 1e-9, ratio: true, ref: `${G11} §4.4.9.4.3.1` }); }
      l.steps = w.steps;
    });
    const big = k => I.layers.reduce((a, b) => (b[k] > a[k] ? b : a)); I.gov = { rup: big('rup'), po: big('po'), Le: I.layers.reduce((a, b) => (b.Le < a.Le ? b : a)) };
    const chk = (id, label, k, l) => checks.push({ id, label: `${label}, layer ${l.i + 1}`, ratio: l[k], step: `l${l.i + 1}.${k}`, layer: l.i });
    chk('in.rup', 'Rupture of the reinforcement', 'rup', I.gov.rup); chk('in.po', 'Pullout', 'po', I.gov.po); if (I.layers.every(l => l.con != null)) { I.gov.con = big('con'); chk('in.con', 'Connection to the facing', 'con', I.gov.con); } else checks.push({ id: 'in.con', label: 'Connection to the facing', ratio: null, st: 'open', step: '' });
    if (I.m === 'ssm') { I.gov.str = big('str'); chk('in.str', 'Strain of the reinforcement (soil failure)', 'str', I.gov.str); }
    { const l = I.gov.Le; checks.push({ id: 'in.Le', label: `Length behind the failure surface, layer ${l.i + 1}`, ratio: l.Le > 0 ? 3 / l.Le : Infinity, step: `l${l.i + 1}.Le`, layer: l.i }); }
    I.checks = checks; return I;
  }
  window.MSEInternal = { internal, tension, pull, fstar, phis, types, method, isExt, connection, KR, MN, ramp };
})();
