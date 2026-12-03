/* apps/ps-bridge/engine/piercrack.js — PCR: crack control of the longitudinal deck bars over an interior support (window.PSBPierCrack).
   Classic script, no DOM. Created 2026-12-03 (engineer, pending/ps-bridge.md: "deck bar crack control at the pier (5.6.7) … next to build";
   fixlog/ps-bridge.md PCR; CLAUDE.md §4).

   A girder made continuous for composite loads (inputs.cont.on, 5.12.3.3) carries the negative moment over the pier with the deck bars of the
   continuity card (A_s in b_eff at d_top below the deck top, the moved engine's R.cont). AASHTO LRFD 10th Ed. (2024) Art. 5.6.7 (crack control
   by distribution of reinforcement), at the Service I load combination (Table 3.4.1-1, every γ = 1.0):
     M_s      = M_DC2,n + M_DW,n + m M_LL+IM,n (HL-93 part) + M_PL,n + M_r,n   (kip-ft, the magnitudes of the pier section of R.cont: the same
                moments as the Strength I M_u,n of the Flexure tab, γ = 1.0; m the owner's live-load multiplier, RIDOT BDM 3.4.1.2 (1 for
                AASHTO); M_PL the pedestrian part, engine/pl.js mPart; M_r,n a negative restraint moment, 5.12.3.3.2, 0 when not computed)
     trigger  5.6.7: the provisions apply where the tension in the cross-section exceeds 80 % of the modulus of rupture at Service I:
                f_t = M_s × 12 / S_td (the deck top fibre, gross composite section of the Section properties tab, deck concrete);
                f_r = 0.24 √f′c (deck concrete; 5.4.2.6, λ = 1, as the app's other f_r); applies when f_t > 0.80 f_r
     f_ss     the tensile stress in the deck bars, cracked elastic section (5.6.7: "calculated tensile stress in steel reinforcement at the
                service limit state"): the deck bars A_s at d = h_c − d_top (R.cont.dN) in tension and the girder concrete below the neutral
                axis in compression, its real outline (b(y): the width at a height y above the soffit, engine/reltension.js widthAt: the
                chord of the outline for NEXT (the stems), the engine's sectionWidthAt otherwise, less the voids of box beams and voided slabs,
                sectionVoids); modular ratio n = E_s / E_c,girder (E_s = 29,000 ksi, 5.4.3.2; E_c of the girder, Section properties tab):
                  x from  ∫₀ˣ b(y) (x − y) dy = n A_s (d − x)   (bisection; the integrals by 800 strips of the girder height)
                  I_cr = ∫₀ˣ b(y) (x − y)² dy + n A_s (d − x)²;   f_ss = n M_s × 12 (d − x) / I_cr
                The strands near the pier are neglected (as the pier section's resistance, R.cont). f_ss ≤ 0.60 f_y (5.6.7). For a compression
                zone within the bottom flange (x ≤ t) this is the rectangle b_bf x² / 2 = n A_s (d − x).
     β_s      = 1 + d_c / (0.7 (h − d_c))   (Eq. 5.6.7-2); h = h_c (the composite depth); d_c = the cover from the deck top to the centre of the
                top bar layer: inputs.cont.dc when entered, else DC_DEF = 2.5 in (engineer 2026-12-03: 2 in clear cover + half a #5 / #6 bar)
     s_max    = 700 γ_e / (β_s f_ss) − 2 d_c   (Eq. 5.6.7-1, in); γ_e = 1.00 Class 1, 0.75 Class 2 exposure (inputs.cont.cls1 === true: Class 1;
                false or absent: Class 2, the class the app's girder crack control takes, for a deck surface exposed to deicing salts)
   Checks (R.checks) only when the bar spacing s (inputs.cont.sBar, in) is entered and 5.6.7 applies:
     'Deck crack control (pier, 5.6.7)'        v = s,    lim = s_max,     r = s / s_max
     'Deck bar stress (pier, 5.6.7)'            v = f_ss, lim = 0.60 f_y, r = f_ss / (0.60 f_y)
   Without s: s_max and f_ss reported (no check), so an existing project's checks are unchanged until a spacing is entered.
   apply(inp, R) -> R with R.pcr = { Ms, MDC2, MDW, MLL, MPL, mLL, Mr, Std, ft, fcd, fr, frLim, applies, As, d, Ec, n, x, Ac, yc, Icr, fss, fy,
     fssLim, hc, dc, dcIn, beta, cls, ge, smax, s, bbf } (Ac: the compression area, yc: its centroid above the soffit; R.pcr undefined without
     continuity). Nothing else in R changes. crack(G, As, d, n): the cracked section alone (the tests' hand cases). */
(function () {
  'use strict';
  const DC_DEF = 2.5;   // in: d_c when blank (engineer 2026-12-03)
  const S = { M: 'Deck crack control (pier, 5.6.7)', F: 'Deck bar stress (pier, 5.6.7)' };
  const num = v => (v === '' || v == null || !isFinite(+v) ? null : +v);
  const ES = 29000, NS = 800;
  /* net concrete width at y (in, above the soffit): the outline's width less the voids (box cell, round voids of a voided slab) */
  function widthNet(G, y) {
    const RT = window.PSBRelTension, w = RT && RT.widthAt ? RT.widthAt(G, y) : sectionWidthAt(G, y);
    const vs = !G.isNext && typeof sectionVoids === 'function' ? sectionVoids(G) : [];
    let v = 0;
    vs.forEach(q => { if (q.type === 'rect') { if (Math.abs(y - q.y) < q.h / 2) v += q.w; }
      else { const r = q.d / 2, e = y - q.y; if (Math.abs(e) < r) v += 2 * Math.sqrt(r * r - e * e); } });
    return Math.max(w - v, 0);
  }
  /* crack(G, As, d, n): the cracked elastic section of the pier: { x, Ac, yc, Icr } (in, in², in, in⁴) */
  function crack(G, As, d, n) {
    const H = Math.min(+G.h, d), dy = H / NS, B = [];
    for (let i = 0; i < NS; i++) B.push(widthNet(G, (i + 0.5) * dy));
    const mom = x => { let Q = 0; for (let i = 0; i < NS; i++) { const y0 = i * dy; if (y0 >= x) break; const t = Math.min(dy, x - y0), yc = y0 + t / 2; Q += B[i] * t * (x - yc); } return Q; };
    const f = x => mom(x) - n * As * (d - x);
    let lo = 0, hi = H;
    if (f(hi) < 0) hi = H;   // the girder alone cannot balance the steel: x = the girder height (reported; not expected)
    else for (let k = 0; k < 100; k++) { const mid = (lo + hi) / 2; if (f(mid) > 0) hi = mid; else lo = mid; }
    const x = hi;
    let Ac = 0, Sy = 0, I = 0;
    for (let i = 0; i < NS; i++) { const y0 = i * dy; if (y0 >= x) break; const t = Math.min(dy, x - y0), yc = y0 + t / 2, a = B[i] * t; Ac += a; Sy += a * yc; I += a * (x - yc) * (x - yc) + B[i] * t * t * t / 12; }
    return { x, Ac, yc: Ac > 0 ? Sy / Ac : 0, Icr: I + n * As * (d - x) * (d - x) };
  }
  function apply(inp, R) {
    if (!R || R.error || !R.cont || !R.cp || !R.g || !inp || !inp.cont || !inp.cont.on) return R;
    const c = R.cont, cn = inp.cont, cp = R.cp, m = inp.mat || {};
    if (!(c.As > 0) || !(c.dN > 0)) return R;
    const own = R.own || {}, mLL = own.mLL === undefined ? 1 : own.mLL;
    const MPL = window.PSBPL && window.PSBPL.mPart ? window.PSBPL.mPart(R, 'pier', c.pier) : 0;
    const MDC2 = c.MDC2n, MDW = c.MDWn, MLL = c.MLLn - MPL, Mr = c.MrnPier || 0;
    const Ms = MDC2 + MDW + mLL * MLL + MPL + Mr;
    const ts = +inp.ts || 0, fcd = ts > 0 ? +m.fcd : +m.fc, Std = cp.Std, ft = Ms * 12 / Std, fr = 0.24 * Math.sqrt(fcd), frLim = 0.8 * fr;
    const applies = ft > frLim;
    const As = c.As, d = c.dN, Ec = cp.Ecg, n = ES / Ec, K = crack(R.g, As, d, n), x = K.x, Icr = K.Icr;
    const fss = Ms > 0 ? n * Ms * 12 * (d - x) / Icr : 0, fy = c.fyr, fssLim = 0.6 * fy;
    const hc = cp.hc, dcIn = num(cn.dc), dc = dcIn != null && dcIn > 0 ? dcIn : DC_DEF, beta = 1 + dc / (0.7 * (hc - dc));
    const cls = cn.cls1 === true ? 1 : 2, ge = cls === 1 ? 1.0 : 0.75;
    const smax = fss > 0 ? 700 * ge / (beta * fss) - 2 * dc : Infinity;
    const sIn = num(cn.sBar), s = sIn != null && sIn > 0 ? sIn : null;
    R.pcr = { Ms, MDC2, MDW, MLL, MPL, mLL, Mr, Std, ft, fcd, fr, frLim, applies, As, d, Ec, n, x, Ac: K.Ac, yc: K.yc, Icr, fss, fy, fssLim, hc, dc,
      dcIn: dcIn != null && dcIn > 0, beta, cls, ge, smax, s, bbf: +R.g.bbf };
    if (applies && s != null) {
      const loc = c.pier ? c.pier.x : 0;
      R.checks.push({ n: S.M, v: s, lim: smax, r: smax > 0 ? s / smax : Infinity, loc, u: 'in', pass: smax > 0 && s <= smax });
      R.checks.push({ n: S.F, v: fss, lim: fssLim, r: fss / fssLim, loc, u: 'ksi', pass: fss <= fssLim });
    }
    return R;
  }
  window.PSBPierCrack = { apply, crack, widthNet, NAMES: S, DC_DEF };
})();
