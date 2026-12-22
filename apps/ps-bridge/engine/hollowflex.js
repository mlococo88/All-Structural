/* apps/ps-bridge/engine/hollowflex.js — HOLF (2026-12-22, §4): the positive-moment flexural resistance of a section with voids where the
   stress block reaches below the top of a void (window.PSBHollowFlex). Classic script, no DOM.

   What was wrong. The moved engine's flexure() (engine/pbd-lldf-flexure.js, verbatim, frozen) takes the compression zone as the flange
   b_eff × h_f and, below it, the width of the girder's top flange, b_w = b_tf. For a box beam or a voided slab b_tf is the full beam width,
   so a block deeper than the top slab counted the void as concrete: c too small, ε_t and φ too high, M_n too high (unconservative). The
   strain-compatibility option (engine/strcomp.js) has the same block.

   What this does. Where β_1 c is below the top of a void (sectionVoids: the drawn void(s), the 3 × 3 in chamfers not drawn, so the void is a
   little large: conservative), the void's area inside the block is taken out of the compression area:
       A_c(a) = (b − b_w) h_f + b_w a − A_v(a)          S_c(a) = (b − b_w) h_f² / 2 + b_w a² / 2 − S_v(a)      (a > h_f; else b a, b a² / 2)
     A_v, S_v: the area of the voids within the depth a and its first moment about the top of the section (depths from the engine's h_c, as d_p):
       a rectangular cell w_v wide from the depth z_v:  A_v = w_v (a − z_v),  S_v = w_v (a² − z_v²) / 2   (to the bottom of the cell)
       a round void (radius r, centre depth z_c):       the circular segment above the depth a
   and the engine's own method is solved again with it: the approximate f_ps of Eq. 5.6.3.1.1-1, f_ps = f_pu (1 − k c / d_p), and
       A_ps f_ps = 0.85 f′c A_c(β_1 c),    M_n = A_ps f_ps d_p − 0.85 f′c S_c,    φ of 5.5.4.2 from ε_t at the new c.
     One rectangular cell: the flanged-section equation 5.6.3.1.1-3 with the webs' width (b_w − w_v) below the top slab:
       c = [A_ps f_pu − 0.85 f′c ((b − b_w) h_f + w_v z_v)] / [0.85 f′c β_1 (b_w − w_v) + k A_ps f_pu / d_p]
     Strand not fully developed (5.9.4.3.2): the tension is the engine's ss.devForce, as in flexure(), and only the block is solved again.
     Strain compatibility: strcomp.js takes voidOf()'s area out of its C and the moment of C.
   AASHTO LRFD 10th Ed. 5.6.2.2 (the rectangular stress block over the concrete in compression), 5.6.3.1.1, 5.6.3.2.2.

   A section without voids, or a block that stays above them: the engine's result object itself, untouched (bit-identical).

   zv(g, cp)          the depth from the top of the section to the top of the highest void (in), or null
   voidOf(g, cp, a)   { A, S }: A_v and S_v within the depth a
   wrap(orig)         the engine's flexure() with the rule above; installed on the global flexure() when this file loads
   after(inp, R)      R.fMid.hol for the worked steps (the engine keeps only its own fields of flexure()); engine/holddown.js, on every result
   steps(add, R, h)   the worked steps at midspan (kit 'fx'), true when it added them;  note(R)  the statement for the Flexure tab / Report
   Result fields added: hol = { zv, Av, Sv, Ac, Sc, b, bw, hf, fcd, rect1: { w, zb } | null, c0, a0, phi0, Mn0, phiMn0 } (…0: the engine's). */
(function () {
  'use strict';
  const W = typeof window !== 'undefined' ? window : globalThis;
  const A10 = 'AASHTO LRFD 10th Ed. ';
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const voidsOf = g => (g && !g.isNext && typeof W.sectionVoids === 'function' ? W.sectionVoids(g) || [] : []);
  const topOf = v => (v.type === 'rect' ? v.y + v.h / 2 : v.y + v.d / 2);
  function zv(g, cp) { const vs = voidsOf(g); return vs.length ? cp.hc - Math.max(...vs.map(topOf)) : null; }
  function voidOf(g, cp, a) {
    let A = 0, S = 0;
    voidsOf(g).forEach(v => {
      const z0 = cp.hc - topOf(v), H = v.type === 'rect' ? v.h : v.d, t = cl(a - z0, 0, H); if (!(t > 0)) return;
      if (v.type === 'rect') { const q = v.w * t; A += q; S += q * (z0 + t / 2); return; }
      const r = v.d / 2, th = Math.acos(cl((r - t) / r, -1, 1)), q = r * r * (th - Math.sin(th) * Math.cos(th));   // the segment of height t
      A += q; S += q * (z0 + r) - 2 / 3 * Math.pow(r * Math.sin(th), 3);
    });
    return { A, S };
  }
  /* the engine's block { A, S } within the depth a */
  const gross = (q, a) => (a <= q.hf ? { A: q.b * a, S: q.b * a * a / 2 } : { A: (q.b - q.bw) * q.hf + q.bw * a, S: ((q.b - q.bw) * q.hf * q.hf + q.bw * a * a) / 2 });
  /* model(inp, g, cp): the engine's flange and web widths, h_f and concrete strength (engine/pbd-lldf-flexure.js flexure()) */
  function model(inp, g, cp) {
    const hasTop = (+inp.ts) > 0, fcd = hasTop ? +inp.mat.fcd : +inp.mat.fc;
    return { hasTop, fcd, b1: cl(0.85 - 0.05 * (fcd - 4), 0.65, 0.85), hf: hasTop ? +inp.ts + (+inp.th) : g.d[0], b: cp.beff, bw: g.btf };
  }
  function wrap(orig) {
    const fx = function (inp, g, cp, ss, x, Pe_fpe) {
      const f = orig.apply(this, arguments), z = f && f.Mn > 0 ? zv(g, cp) : null; if (z == null) return f;
      const q = model(inp, g, cp), fpu = +inp.str.fpu, k = inp.str.lowlax ? 0.28 : 0.38, at = ss.at(x), Aps = at.Aps, dpF = cp.hc - at.cgs;
      const cF = dpF * (1 - f.fpsFull / fpu) / k;   // the engine's c with the strand fully developed (f_ps of Eq. 5.6.3.1.1-1 solved for c)
      if (!(q.b1 * cF > z + 1e-9) && !(f.a > z + 1e-9)) return f;
      const net = a => { const G = gross(q, a), v = voidOf(g, cp, a); return { A: G.A - v.A, S: G.S - v.S, v }; };
      const solve = T => { let lo = 1e-6, hi = cp.hc / q.b1; for (let i = 0; i < 200; i++) { const m = (lo + hi) / 2; if (0.85 * q.fcd * net(q.b1 * m).A > T(m)) hi = m; else lo = m; if (hi - lo < 1e-12) break; } return (lo + hi) / 2; };
      let c = solve(m => Aps * fpu * (1 - k * m / dpF)), fpsFull = fpu * (1 - k * c / dpF), fps = fpsFull, dp = dpF, devGov = false;
      const fpe = +Pe_fpe || 0, dev = fpe > 0 && ss.devForce ? ss.devForce(x, fpsFull, fpe) : null;
      if (dev && dev.T < Aps * fpsFull - 1e-6) { devGov = true; const T = Math.max(dev.T, 0); fps = Aps > 0 ? T / Aps : 0; dp = cp.hc - (T > 0 ? dev.cgs : at.cgs); c = solve(() => T); }
      const a = q.b1 * c, n = net(a), Mn = Math.max(Aps * fps * dp - 0.85 * q.fcd * n.S, 0), et = 0.003 * (f.dt / Math.max(c, 1e-6) - 1), phi = cl(0.75 + 0.25 * (et - 0.002) / 0.003, 0.75, 1.0);
      const vs = voidsOf(g), one = vs.length === 1 && vs[0].type === 'rect' && a <= z + vs[0].h + 1e-9 && a > q.hf ? { w: vs[0].w, h: vs[0].h } : null;
      return Object.assign({}, f, { c, a, fps, fpsFull, devGov, dp, et, phi, rect: false, Mn, phiMn: phi * Mn,
        hol: { zv: z, Av: n.v.A, Sv: n.v.S, Ac: n.A, Sc: n.S, b: q.b, bw: q.bw, hf: q.hf, fcd: q.fcd, rect1: one, c0: f.c, a0: f.a, phi0: f.phi, Mn0: f.Mn, phiMn0: f.phiMn } });
    };
    Object.defineProperty(fx, '__psbHollow', { value: true });
    return fx;
  }
  if (typeof W.flexure === 'function' && !W.flexure.__psbHollow) W.flexure = wrap(W.flexure);

  function after(inp, R) {
    const f = R && !R.error && R.fMid, z = f && R.g && R.cp ? zv(R.g, R.cp) : null;
    if (z == null || f.hol || R.flexMethod === 'strain' || !(f.a > z)) return R;
    const q = W.flexure(inp, R.g, R.cp, R.ss, cl(Math.min(f.x, R.L - f.x), R.ss.lt / 12, R.L / 2), R.fpe); if (q.hol) f.hol = q.hol;   // the same call as the engine's flexFull
    return R;
  }
  /* steps(add, R, { n, g, fpu, kk, Aps }): the midspan solution where the void is in the block (R.fMid.hol, the approximate method) */
  function steps(add, R, h) {
    const f = R.fMid, q = f && f.hol; if (!q) return false;
    const { n, g, fpu, kk, Aps } = h, r1 = q.rect1, cp = R.cp;
    add({ id: 'dp', label: 'Depth to the strand centroid at midspan', sym: 'd_{p}', eq: 'h_{c} - y_{ps}', sub: `${n(cp.hc, 2)} - ${n(cp.hc - f.dp, 3)}`, value: f.dp, unit: 'in', d: 2 }, cp.hc - (cp.hc - f.dp), 'fMid.dp');
    zSteps(add, R, h);
    if (f.devGov) add({ id: 'c', label: 'Neutral axis depth (strand not fully developed: the block that balances the developed tension, the void taken out)', sym: 'c', value: f.c, unit: 'in', d: 2, ref: A10 + '5.9.4.3.2, 5.6.2.2' }, undefined, 'fMid.c');
    else if (r1) add({ id: 'c', label: 'Neutral axis depth (the block reaches into the cell: the webs only below the top slab)', sym: 'c',
      eq: '\\frac{A_{ps}f_{pu} - 0.85\\,f^{\\prime}_{c}\\left[(b - b_{w})h_{f} + w_{v}z_{v}\\right]}{0.85\\,f^{\\prime}_{c}\\,\\beta_{1}(b_{w} - w_{v}) + k\\,A_{ps}\\frac{f_{pu}}{d_{p}}}',
      sub: `\\frac{${n(Aps, 3)}(${n(fpu, 0)}) - 0.85(${n(q.fcd, 2)})[(${n(q.b, 2)} - ${n(q.bw, 2)})(${n(q.hf, 2)}) + ${n(r1.w, 2)}(${n(q.zv, 2)})]}{0.85(${n(q.fcd, 2)})(${n(f.b1, 3)})(${n(q.bw, 2)} - ${n(r1.w, 2)}) + ${kk}(${n(Aps, 3)})\\frac{${n(fpu, 0)}}{${n(f.dp, 2)}}}`,
      value: f.c, unit: 'in', d: 2, ref: A10 + 'Eq. 5.6.3.1.1-3',
      note: `b = b_eff, b_w = ${n(q.bw, 2)} in the beam width, w_v = ${n(r1.w, 2)} in the cell: ${n(q.bw - r1.w, 2)} in of web below the top slab. k = ${kk}. With the cell counted as concrete c would be ${n(q.c0, 2)} in and φ = ${n(q.phi0, 3)}.` },
      (Aps * fpu - 0.85 * q.fcd * ((q.b - q.bw) * q.hf + r1.w * q.zv)) / (0.85 * q.fcd * f.b1 * (q.bw - r1.w) + kk * Aps * fpu / f.dp), 'fMid.c');
    else add({ id: 'c', label: 'Neutral axis depth (the block reaches into the voids)', sym: 'c', eq: 'A_{ps}f_{pu}\\left(1 - k\\frac{c}{d_{p}}\\right) = 0.85\\,f^{\\prime}_{c}\\,A_{c}(\\beta_{1}c)', sub: '', value: f.c, unit: 'in', d: 2, ref: A10 + '5.6.2.2, Eq. 5.6.3.1.1-1',
      note: `Found by trial (bisection): the c at which the strand force equals the block's, A_c below. k = ${kk}. With the voids counted as concrete c would be ${n(q.c0, 2)} in and φ = ${n(q.phi0, 3)}.` }, undefined, 'fMid.c');
    add({ id: 'a', label: 'Depth of the stress block', sym: 'a', eq: '\\beta_{1}\\,c', sub: `${n(f.b1, 3)}(${n(f.c, 3)})`, value: f.a, unit: 'in', d: 2 }, f.b1 * f.c, 'fMid.a');
    aSteps(add, R, h);
    if (!f.devGov) add({ id: 'fps', label: 'Average stress in the strands at nominal resistance', sym: 'f_{ps}', eq: 'f_{pu}\\left(1 - k\\frac{c}{d_{p}}\\right)', sub: `${n(fpu, 0)}\\left(1 - ${kk}\\left(\\frac{${n(f.c, 3)}}{${n(f.dp, 2)}}\\right)\\right)`, value: f.fps, unit: 'ksi', d: 1, ref: A10 + 'Eq. 5.6.3.1.1-1',
      note: `Equilibrium: A_ps f_ps = ${n(Aps * f.fps, 1)} kip = 0.85 f′c A_c = ${n(0.85 * q.fcd * q.Ac, 1)} kip.` }, fpu * (1 - kk * f.c / f.dp), 'fMid.fps');
    else add({ id: 'fps', label: 'Average developed strand stress (5.9.4.3.2)', sym: 'f_{ps}', value: f.fps, unit: 'ksi', d: 1, ref: A10 + '5.9.4.3.2' }, undefined, 'fMid.fps');
    add({ id: 'Mn', label: 'Nominal flexural resistance (the void taken out of the block)', sym: 'M_{n}', eq: 'A_{ps}f_{ps}\\,d_{p} - 0.85\\,f^{\\prime}_{c}\\,S_{c}', sub: `${n(Aps, 3)}(${n(f.fps, 2)})(${n(f.dp, 2)}) - 0.85(${n(q.fcd, 2)})(${g(q.Sc, 1)})`, value: f.Mn, unit: 'kip-in', d: 0, ref: A10 + '5.6.3.2.2',
      note: `= ${n(f.Mn / 12, 1)} kip-ft.` }, Aps * f.fps * f.dp - 0.85 * q.fcd * q.Sc, 'fMid.Mn');
    return true;
  }
  /* zSteps: the depth of the void; aSteps: the compression area and its first moment (both methods) */
  function zSteps(add, R, h) {
    const q = R.fMid.hol; add({ id: 'zv', label: 'Depth from the top of the section to the top of the void', sym: 'z_{v}', eq: 'h_{c} - y_{v,top}', sub: `${h.n(R.cp.hc, 2)} - ${h.n(R.cp.hc - q.zv, 2)}`, value: q.zv, unit: 'in', d: 2,
      note: 'y_v,top: the top of the void above the soffit (Section properties tab). The stress block goes below it, so the void is taken out of the compression area.' }, R.cp.hc - (R.cp.hc - q.zv), 'fMid.hol.zv');
  }
  function aSteps(add, R, h) {
    const f = R.fMid, q = f.hol, { n, g } = h, r1 = q.rect1, a = f.a, fl = Math.abs(q.b - q.bw) > 1e-9 && q.hf > 0;
    add({ id: 'Av', label: 'Void area within the block', sym: 'A_{v}', eq: r1 ? 'w_{v}(a - z_{v})' : '', sub: r1 ? `${n(r1.w, 2)}(${n(a, 3)} - ${n(q.zv, 2)})` : '', value: q.Av, unit: 'in^{2}', d: 1, note: r1 ? '' : 'The part of each void above the depth a (a round void: the circular segment).' }, r1 ? r1.w * (a - q.zv) : undefined, 'fMid.hol.Av');
    add({ id: 'Ac', label: 'Concrete area in compression', sym: 'A_{c}', eq: fl ? '(b - b_{w})h_{f} + b_{w}a - A_{v}' : 'b_{w}\\,a - A_{v}', sub: fl ? `(${n(q.b, 2)} - ${n(q.bw, 2)})(${n(q.hf, 2)}) + ${n(q.bw, 2)}(${n(a, 3)}) - ${n(q.Av, 1)}` : `${n(q.bw, 2)}(${n(a, 3)}) - ${n(q.Av, 1)}`, value: q.Ac, unit: 'in^{2}', d: 1, ref: A10 + '5.6.2.2' },
      (q.b - q.bw) * q.hf + q.bw * a - q.Av, 'fMid.hol.Ac');
    add({ id: 'Sv', label: 'First moment of that void area about the top', sym: 'S_{v}', eq: r1 ? '\\frac{w_{v}(a^{2} - z_{v}^{2})}{2}' : '', sub: r1 ? `\\frac{${n(r1.w, 2)}(${n(a, 3)}^{2} - ${n(q.zv, 2)}^{2})}{2}` : '', value: q.Sv, unit: 'in^{3}', d: 1 }, r1 ? r1.w * (a * a - q.zv * q.zv) / 2 : undefined, 'fMid.hol.Sv');
    add({ id: 'Sc', label: 'First moment of the concrete in compression about the top', sym: 'S_{c}', eq: fl ? '\\frac{(b - b_{w})h_{f}^{2} + b_{w}a^{2}}{2} - S_{v}' : '\\frac{b_{w}\\,a^{2}}{2} - S_{v}',
      sub: fl ? `\\frac{(${n(q.b, 2)} - ${n(q.bw, 2)})(${n(q.hf, 2)})^{2} + ${n(q.bw, 2)}(${n(a, 3)})^{2}}{2} - ${n(q.Sv, 1)}` : `\\frac{${n(q.bw, 2)}(${n(a, 3)})^{2}}{2} - ${n(q.Sv, 1)}`, value: q.Sc, unit: 'in^{3}', d: 1 },
      ((q.b - q.bw) * q.hf * q.hf + q.bw * a * a) / 2 - q.Sv, 'fMid.hol.Sc');
  }
  /* note(R): '' for a section without voids */
  function note(R) {
    if (!R || !R.g || !R.cp) return ''; const z = zv(R.g, R.cp); if (z == null) return '';
    const q = R.fMid && R.fMid.hol;
    return `Section with voids: where the stress block goes below the top of a void (${z.toFixed(2)} in below the top of the section), the void is taken out of the compression area in c, M_n and φ (AASHTO LRFD 5.6.2.2, 5.6.3.2.2; HOLF). At midspan the block is ${(+R.fMid.a).toFixed(2)} in deep: ${q ? `into the void${q.phiMn0 ? ` (with the void counted as concrete φM_n would be ${(q.phiMn0 / 12).toFixed(1)} kip-ft instead of ${(R.fMid.phiMn / 12).toFixed(1)})` : ''}` : 'above the void, nothing taken out'}.`;
  }
  W.PSBHollowFlex = { zv, voidOf, wrap, after, steps, zSteps, aSteps, note };
})();
