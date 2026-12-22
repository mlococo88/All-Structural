/* apps/ps-bridge/engine/strcomp.js — SCF (2026-12-04, §4; engineer: "We can add strain compatibility but that should be off by default"):
   the nominal flexural resistance by strain compatibility (AASHTO LRFD 10th Ed. 5.6.3.2.5) as an option, base.opt.flexStrain:
   true | false (absent = false, the approximate method of 5.6.3.1.1: every project saved before, unchanged).
   window.PSBStrComp = { on, run, flexure, curve, steps, note }.
   on(inp)                 true when inp.opt.flexStrain === true.
   run(inp, inner)         with the option on, inner(inp) runs with the engine's global flexure() swapped for flexure() below (as
                           engine/lldf-next.js swaps distFactors); off: inner(inp) itself. Every caller of flexure() in the engine gets
                           it: the flexure check along the span (R.flexFull, R.fMid, R.flexGov), the minimum reinforcement and the rating
                           (which read φM_n there) and d_v = max(d_p − a/2, 0.9 d_p, 0.72 h) of the shear stations (5.7.2.8: d_p, a of
                           this solution).
   flexure(inp, g, cp, ss, x, fpe)
                           the engine's flexure() result fields { c, a, fps, fpsFull, devGov, dp, dpFull, dt, et, phi, rect, Mn, phiMn, b1 }
                           by strain compatibility, plus sc { layers, ec, T, C, Ep, Pe, e, Ecg } (the worked values). The model:
                           - each strand layer i (a bond group of a row, and the draped strands at their height at x) at d_i = h_c − y_i;
                           - its strain ε_i = ε_1 + ε_2,i + ε_3,i: ε_1 = f_pe / E_p (the effective prestress); ε_2,i the decompression of the
                             concrete at the layer, (P_e / E_c)(1/A + e (y_b − y_i) / I) on the girder section (P_e = f_pe A_ps at x, e its
                             eccentricity, E_c the girder's final modulus); ε_3,i = 0.003 (d_i − c) / c;
                           - its stress from the PCI strand curve (curve() below), not more than the stress the strand can develop at x
                             (5.9.4.3.2: the engine's ss.devStress with that stress, the same ramp as the approximate method's);
                           - the compression block as the engine's: 0.85 f′c (deck, or the girder without one) over a = β_1 c, width b = b_eff
                             in the flange h_f, then the web (b_w) below it;
                           - c by bisection on Σ A_i f_i = C; M_n = Σ A_i f_i d_i − C × its depth from the top; f_ps = Σ A_i f_i / Σ A_i;
                             d_p = Σ A_i f_i d_i / Σ A_i f_i; ε_t and φ as the engine (5.5.4.2, d_t = h_c − y_low).
                           No strand at x (A_ps = 0) or no effective prestress: the engine's own result.
   curve(eps, fpu)         the PCI stress–strain relation of seven-wire low-relaxation strand: 270 ksi: f = 28,500 ε for ε ≤ 0.0086,
                           270 − 0.04 / (ε − 0.007) above; 250 ksi: 28,500 ε for ε ≤ 0.0076, 250 − 0.04 / (ε − 0.0064) above.
   steps(add, R, h)        the worked steps of the midspan solution (kit 'fx', ids fx.sc.*; h = { n, g, fpu }); true when it added them.
   note(R)                 the method statement of the Flexure tab and the report.
   Classic script, no DOM. */
(function () {
  'use strict';
  const W = () => (typeof window !== 'undefined' ? window : globalThis);
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const EPC = 28500;   // ksi, the modulus of the PCI curve's linear part
  const on = inp => !!(inp && inp.opt && inp.opt.flexStrain === true);
  function curve(eps, fpu) {
    if (+fpu < 260) return eps <= 0.0076 ? EPC * eps : 250 - 0.04 / (eps - 0.0064);
    return eps <= 0.0086 ? EPC * eps : 270 - 0.04 / (eps - 0.007);
  }
  /* the strand layers at x: bond groups and the draped strands, with full areas (the developed stress carries the transfer and
     development ramps, as the engine's ss.devForce) */
  function layers(inp, ss, x) {
    const Ab = ss.st.Ab, L = +inp.L, out = ss.groups.map(gp => ({ n: gp.n, A: gp.n * Ab, y: +gp.y, dbnd: +gp.dbnd || 0, harp: false }));
    if (ss.nh > 0) {
      const hp = ss.hp, a = hp.frac * L, xm = Math.min(x, L - x);
      const y = xm >= a ? +hp.yMid : (+hp.yEnd) + ((+hp.yMid) - (+hp.yEnd)) * (xm / a);   // engine/pbd-strands.js yHarp
      out.push({ n: ss.nh, A: ss.nh * Ab, y, dbnd: 0, harp: true });
    }
    return out;
  }
  function solve(inp, g, cp, ss, x, fpe) {
    const fpu = +inp.str.fpu, Ep = +inp.str.Ep || EPC, hasTop = (+inp.ts) > 0, fcd = hasTop ? +inp.mat.fcd : +inp.mat.fc;
    const b1 = cl(0.85 - 0.05 * (fcd - 4), 0.65, 0.85);
    const hf = hasTop ? (+inp.ts + (g.isNext ? 0 : +inp.th)) : (g.isNext ? g.next.ft : g.d[0]);
    const b = cp.beff, bw = g.isNext ? g.bw : g.btf, hc = cp.hc;
    const aX = ss.at(x), Pe = fpe * aX.Aps, e = g.yb - aX.cgs, Ecg = cp.Ecg;
    const Ls = layers(inp, ss, x).map(l => {
      const d = hc - l.y, e1 = fpe / Ep, e2 = Pe / Ecg * (1 / g.A + e * (g.yb - l.y) / g.I);
      return Object.assign(l, { d, e1, e2 });
    });
    const HF = W().PSBHollowFlex, zv = HF ? HF.zv(g, cp) : null;   // HOLF: the depth to the top of the voids (null: none)
    const at = c => {
      let T = 0, Td = 0, Tu = 0, dev = false;
      const rows = Ls.map(l => {
        const e3 = 0.003 * (l.d - c) / c, eps = l.e1 + l.e2 + e3, fc = curve(eps, fpu);
        const fd = ss.devStress ? ss.devStress(x, fc, fpe, l.dbnd) : fc, f = Math.max(Math.min(fc, fd), 0);
        if (fd < fc - 1e-9) dev = true;
        T += l.A * f; Td += l.A * f * l.d; Tu += l.A * Math.max(fc, 0);
        return Object.assign({}, l, { e3, eps, fc, f, T: l.A * f });
      });
      const a = b1 * c, k = 0.85 * fcd;
      let C = a <= hf ? k * b * a : k * ((b - bw) * hf + bw * a);
      let MC = a <= hf ? k * b * a * a / 2 : k * ((b - bw) * hf * hf / 2 + bw * a * a / 2);   // moment of C about the top
      const v = zv != null && a > zv + 1e-9 ? HF.voidOf(g, cp, a) : null;   // HOLF (2026-12-22): the void inside the block taken out
      if (v) { C -= k * v.A; MC -= k * v.S; }
      return { c, a, T, Td, Tu, C, MC, dev, rows, rect: a <= hf && !v, v };
    };
    let lo = 1e-4, hi = hc;
    for (let i = 0; i < 100; i++) { const m = (lo + hi) / 2, s = at(m); if (s.C > s.T) hi = m; else lo = m; if (hi - lo < 1e-9) break; }
    const s = at((lo + hi) / 2), Asum = Ls.reduce((t, l) => t + l.A, 0);
    return { s, b1, hf, b, bw, fcd, Ep, Pe, e, Ecg, Asum, aX, zv };
  }
  /* hol(q, s, g): HOLF: the record of engine/hollowflex.js for the worked steps (no comparison values: the block is solved with the void out) */
  function hol(q, s, g) {
    const vs = W().sectionVoids(g), r1 = vs.length === 1 && vs[0].type === 'rect' && s.a <= q.zv + vs[0].h + 1e-9 && s.a > q.hf ? { w: vs[0].w, h: vs[0].h } : null, k = 0.85 * q.fcd;
    return { zv: q.zv, Av: s.v.A, Sv: s.v.S, Ac: s.C / k, Sc: s.MC / k, b: q.b, bw: q.bw, hf: q.hf, fcd: q.fcd, rect1: r1 };
  }
  function makeFlexure(orig) {
    return function (inp, g, cp, ss, x, fpe) {
      const a_ = ss.at(x), fpeU = +fpe || 0;
      if (!(a_.Aps > 0) || !(fpeU > 0) || !ss.groups) return orig(inp, g, cp, ss, x, fpe);
      const q = solve(inp, g, cp, ss, x, fpeU), s = q.s;
      const Mn = Math.max(s.Td - s.MC, 0), fps = q.Asum > 0 ? s.T / q.Asum : 0, dp = s.T > 0 ? s.Td / s.T : cp.hc - a_.cgs;
      const dt = cp.hc - ss.yLow, et = 0.003 * (dt / Math.max(s.c, 1e-6) - 1), phi = cl(0.75 + 0.25 * (et - 0.002) / 0.003, 0.75, 1.0);
      return { c: s.c, a: s.a, fps, fpsFull: q.Asum > 0 ? s.Tu / q.Asum : 0, devGov: s.dev, dp, dpFull: cp.hc - a_.cgs, dt, et, phi, rect: s.rect,
        Mn, phiMn: phi * Mn, b1: q.b1, ...(s.v ? { hol: hol(q, s, g) } : {}),
        sc: { layers: s.rows, T: s.T, C: s.C, MC: s.MC, Td: s.Td, Asum: q.Asum, Ep: q.Ep, Pe: q.Pe, e: q.e, Ecg: q.Ecg, hf: q.hf, b: q.b, bw: q.bw, fcd: q.fcd, fpe: fpeU, x } };
    };
  }
  const base = () => { const w = W(); return w.__psbFlexOrig || w.flexure; };
  const flexure = (...a) => makeFlexure(base())(...a);
  function run(inp, inner) {
    if (!on(inp)) return inner(inp);
    const w = W(), orig = w.flexure;
    if (typeof orig !== 'function') return inner(inp);
    const nested = !!w.__psbFlexOrig;
    if (!nested) w.__psbFlexOrig = orig;
    w.flexure = makeFlexure(w.__psbFlexOrig);
    let R; try { R = inner(inp); } finally { w.flexure = orig; if (!nested) delete w.__psbFlexOrig; }
    if (R && !R.error) {
      R.flexMethod = 'strain';
      // the layer values of the midspan solution, for the worked steps (the engine keeps the result fields only): the same call as its flexFull
      const f = R.fMid, ss = R.ss;
      if (f && ss && R.g && R.cp) { const L = R.L, xe = cl(Math.min(f.x, L - f.x), ss.lt / 12, L / 2), q = makeFlexure(nested ? w.__psbFlexOrig : orig)(inp, R.g, R.cp, ss, xe, R.fpe); if (q.sc) f.sc = q.sc; if (q.hol) f.hol = q.hol; }
    }
    return R;
  }
  /* steps(add, R, { n, g, fpu }): the midspan solution, layer by layer */
  function steps(add, R, h) {
    const f = R.fMid, q = f && f.sc; if (!q) return false;
    const n = h.n, g = h.g, A10 = 'AASHTO LRFD 10th Ed. ';
    add({ id: 'sc.e1', label: 'Strain in the strand from the effective prestress', sym: '\\varepsilon_{1}', eq: '\\frac{f_{pe}}{E_{p}}', sub: `\\frac{${n(q.fpe, 2)}}{${g(q.Ep, 0)}}`,
      value: q.fpe / q.Ep, unit: '', d: 5, ref: A10 + '5.6.3.2.5' }, q.fpe / q.Ep, 'fMid.sc.layers.0.e1');
    q.layers.forEach((l, i) => {
      const nm = l.harp ? `draped strands (${l.n})` : `row at y = ${n(l.y, 2)} in (${l.n} strands${l.dbnd > 0 ? `, debonded ${n(l.dbnd, 1)} ft` : ''})`, p = `fMid.sc.layers.${i}.`;
      add({ id: `sc.${i}.e2`, label: `Decompression strain at the ${nm}`, sym: `\\varepsilon_{2,${i + 1}}`, eq: '\\frac{P_{e}}{E_{c}}\\left(\\frac{1}{A} + \\frac{e\\,(y_{b} - y_{i})}{I}\\right)',
        sub: `\\frac{${n(q.Pe, 1)}}{${g(q.Ecg, 0)}}\\left(\\frac{1}{${n(R.g.A, 1)}} + \\frac{${n(q.e, 3)}(${n(R.g.yb, 3)} - ${n(l.y, 3)})}{${g(R.g.I, 0)}}\\right)`, value: l.e2, unit: '', d: 6,
        note: 'The concrete strain at the strand level from the effective prestress, girder section (P_e = f_pe A_ps at midspan).' }, q.Pe / q.Ecg * (1 / R.g.A + q.e * (R.g.yb - l.y) / R.g.I), p + 'e2');
      add({ id: `sc.${i}.e3`, label: `Strain from the flexure at the ${nm}`, sym: `\\varepsilon_{3,${i + 1}}`, eq: '0.003\\,\\frac{d_{i} - c}{c}', sub: `0.003\\,\\frac{${n(l.d, 3)} - ${n(f.c, 4)}}{${n(f.c, 4)}}`,
        value: l.e3, unit: '', d: 5 }, 0.003 * (l.d - f.c) / f.c, p + 'e3');
      const lo250 = +h.fpu < 260, big = l.eps > (lo250 ? 0.0076 : 0.0086), lim = lo250 ? ['250', '0.0064'] : ['270', '0.007'];
      add({ id: `sc.${i}.f`, label: `Strand stress at the ${nm} (ε = ε_1 + ε_2 + ε_3 = ${n(l.eps, 5)})`, sym: `f_{ps,${i + 1}}`,
        eq: big ? `${lim[0]} - \\frac{0.04}{\\varepsilon - ${lim[1]}}` : '28{,}500\\,\\varepsilon', sub: big ? `${lim[0]} - \\frac{0.04}{${n(l.eps, 5)} - ${lim[1]}}` : `28{,}500(${n(l.eps, 5)})`,
        value: l.f, unit: 'ksi', d: 2, note: `PCI strand stress–strain curve${l.f < l.fc - 1e-9 ? `; ${n(l.fc, 2)} ksi limited to ${n(l.f, 2)} ksi, the stress the strand can develop at the section (5.9.4.3.2)` : ''}.` }, l.f, p + 'f');
    });
    add({ id: 'sc.T', label: 'Total strand tension', sym: 'T', eq: '\\sum A_{i}\\,f_{ps,i}', sub: q.layers.map(l => `${n(l.A, 3)}(${n(l.f, 2)})`).join(' + '), value: q.T, unit: 'kip', d: 1 },
      q.layers.reduce((t, l) => t + l.A * l.f, 0), 'fMid.sc.T');
    const addC = () => add({ id: 'c', label: 'Neutral axis depth (strain compatibility: the c at which C = T)', sym: 'c', value: f.c, unit: 'in', d: 3, ref: A10 + '5.6.3.2.5',
      note: 'Found by trial (bisection): each trial c gives the strains ε_3,i, the layer stresses and T above, and C; c is where they balance.' }, undefined, 'fMid.c');
    const addA = () => add({ id: 'a', label: 'Depth of the stress block', sym: 'a', eq: '\\beta_{1}\\,c', sub: `${n(f.b1, 3)}(${n(f.c, 4)})`, value: f.a, unit: 'in', d: 2 }, f.b1 * f.c, 'fMid.a');
    const HF = W().PSBHollowFlex, hq = f.hol && HF ? f.hol : null;   // HOLF: the block reaches into a void
    if (hq) { HF.zSteps(add, R, { n, g }); addC(); addA(); HF.aSteps(add, R, { n, g });
      add({ id: 'sc.C', label: 'Concrete compression at that c (the void taken out)', sym: 'C', eq: '0.85\\,f^{\\prime}_{c}\\,A_{c}', sub: `0.85(${n(q.fcd, 2)})(${n(hq.Ac, 2)})`, value: q.C, unit: 'kip', d: 1, ref: A10 + '5.6.2.2', note: 'C = T: equilibrium.' }, 0.85 * q.fcd * hq.Ac, 'fMid.sc.C'); }
    else add({ id: 'sc.C', label: `Concrete compression at that c (${f.rect ? 'block in the flange' : 'flange, then web'})`, sym: 'C', eq: f.rect ? '0.85\\,f^{\\prime}_{c}\\,b\\,\\beta_{1}c' : '0.85\\,f^{\\prime}_{c}[(b - b_{w})h_{f} + b_{w}\\beta_{1}c]',
      sub: f.rect ? `0.85(${n(q.fcd, 2)})(${n(q.b, 2)})(${n(f.b1, 3)})(${n(f.c, 4)})` : `0.85(${n(q.fcd, 2)})[(${n(q.b, 2)} - ${n(q.bw, 2)})(${n(q.hf, 2)}) + ${n(q.bw, 2)}(${n(f.b1, 3)})(${n(f.c, 4)})]`,
      value: q.C, unit: 'kip', d: 1, ref: A10 + '5.6.2.2', note: `b = b_eff, h_f = ${n(q.hf, 2)} in${f.rect ? '' : `, b_w = ${n(q.bw, 2)} in`} (as the approximate method). C = T: equilibrium.` },
      f.rect ? 0.85 * q.fcd * q.b * f.b1 * f.c : 0.85 * q.fcd * ((q.b - q.bw) * q.hf + q.bw * f.b1 * f.c), 'fMid.sc.C');
    if (!hq) { addC(); addA(); }
    add({ id: 'fps', label: 'Average strand stress at nominal resistance', sym: 'f_{ps}', eq: '\\frac{T}{\\sum A_{i}}', sub: `\\frac{${n(q.T, 1)}}{${n(q.Asum, 3)}}`, value: f.fps, unit: 'ksi', d: 1 }, q.T / q.Asum, 'fMid.fps');
    add({ id: 'dp', label: 'Depth to the strand tension centroid', sym: 'd_{p}', eq: '\\frac{\\sum A_{i}f_{ps,i}\\,d_{i}}{T}', sub: `\\frac{${g(q.Td, 0)}}{${n(q.T, 1)}}`, value: f.dp, unit: 'in', d: 2 }, q.Td / q.T, 'fMid.dp');
    add({ id: 'Mn', label: 'Nominal flexural resistance (strain compatibility)', sym: 'M_{n}', eq: '\\sum A_{i}f_{ps,i}\\,d_{i} - C\\,\\bar{y}_{C}', sub: `${g(q.Td, 0)} - ${g(q.MC, 0)}`, value: f.Mn, unit: 'kip-in', d: 0,
      ref: A10 + '5.6.3.2.5', note: `= ${n(f.Mn / 12, 1)} kip-ft. C ȳ_C: the moment of the compression about the top of the deck${hq ? ' (0.85 f′c S_c)' : f.rect ? ' (C a/2)' : ' (flange C at h_f/2, web C at a/2)'}.` }, q.Td - q.MC, 'fMid.Mn');
    return true;
  }
  const note = R => (R && R.flexMethod === 'strain'
    ? 'Flexural resistance by strain compatibility (AASHTO LRFD 5.6.3.2.5; the option on the Materials tab, Prestressing strand card): each strand layer\'s strain is the effective prestress strain f_pe/E_p, plus the decompression of the concrete at the layer (girder section), plus 0.003(d_i − c)/c; its stress is from the PCI stress–strain curve of 270 ksi low-relaxation strand, not more than the stress the strand can develop at the section (5.9.4.3.2). The compression block is the same as the approximate method\'s (0.85 f′c over β_1 c, the flange width b_eff in h_f, then the web). c is found so that C = T. d_v of the shear checks uses d_p and a of this solution (5.7.2.8).'
    : '');
  W().PSBStrComp = { on, run, flexure, curve, steps, note, layers };
})();
