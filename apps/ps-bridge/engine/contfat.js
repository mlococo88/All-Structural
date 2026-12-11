/* apps/ps-bridge/engine/contfat.js — CFAT: Fatigue I on the continuous unit (window.PSBContFat). Classic script, no DOM.
   Created 2026-12-10 (engineer, 2026-12-10: "we've got to use the continuous span"; fatigue on the continuous-span moments and a fatigue
   check of the deck bars over the pier: "Yes"). §4 change: fixlog/ps-bridge.md CFAT.

   Code (cited, not copied): AASHTO LRFD 10th Ed. (2024)
     Art. 3.6.1.4.1   the fatigue truck: the design truck with a constant 30 ft rear axle spacing, no lane load; one lane.
     Art. 3.6.2.1     IM = 15 % for fatigue.   Table 3.4.1-1: Fatigue I, γ_LL = 1.75.
     Art. 5.5.3.1     fatigue of the reinforcement need not be checked where the section is in compression under the permanent loads,
                      the effective prestress and Fatigue I (the engine's trigger: tension above 0.095 √f'c); concrete compression under
                      Fatigue I + ½ (effective prestress + permanent) ≤ 0.40 f'c.
     Art. 5.5.3.2     reinforcing bars: γ (Δf) ≤ (ΔF)_TH = 26 − 22 f_min / f_y (ksi); f_min the minimum live-load stress from Fatigue I
                      combined with the permanent loads, + tension.
     Art. 5.5.3.3     prestressing strand: (ΔF)_TH = 18 ksi (radius of curvature ≥ 30 ft).

   Before (the moved engine, pbd-compute.js, frozen; also on a continuous unit): the simple-span fatigue truck moment at midspan,
   M_fat,g = M_fat (1.15) DF_fat (hl.Mfat, the simple span L); the strand range from 1.75 M_fat,g at midspan; concrete: the top at midspan
   with 1.75 M_fat,g, the bottom ½ (prestress + permanent) only; no fatigue check of the deck bars over the pier.
   After (this file, on a unit made continuous for composite loads, R.fe; applied in PSBHoldDown.compute): the fatigue-truck envelope of the
   continuous unit, the engine's own (PBD.sgBeam(spans).MF: per node the largest positive and negative moment of one fatigue truck, both
   directions, with the 1.15 IM; one lane, no DF), times DF_fat (the same single-lane factor as before):
     strand:   at every station x of the span, the bottom-fibre range Δf_b(x) = 1.75 DF_fat (M⁺(x) − M⁻(x)) × 12 / S_bc (M⁻ ≤ 0: the
               truck in another span lifts the girder); the cracking trigger f_b,min(x) = f_b,perm(x) − 1.75 DF_fat M⁺(x) × 12 / S_bc against
               −0.095 √f'c (f_b,perm(x): the Service III bottom stress without the live load, the engine's grid, positive restraint
               included); Δf_p(x) = (E_p / E_c) Δf_b(x), × 1.5 where cracked (the engine's approximation, as before); the largest governs.
     concrete: top ½ f_t,perm(x) + 1.75 DF_fat M⁺(x) × 12 / S_tg, bottom ½ f_b,perm(x) + 1.75 DF_fat |M⁻(x)| × 12 / S_bc (the
               negative fatigue moment near the piers compresses the bottom); the largest over the span against 0.40 f'c.
     deck bars over the pier (new): at the governing pier of the span (R.cont.pier), the cracked section of the pier (engine/piercrack.js,
               the girder with the deck bars A_s, n = E_s / E_c; the deck taken as cracked over the pier, as for 5.6.7):
               γΔf = n × 1.75 DF_fat (M⁺ − M⁻) × 12 (d − x) / I_cr;
               f_min = n (M_perm − 1.75 DF_fat M⁺) × 12 (d − x) / I_cr, M_perm = M_DC2 + M_DW + M_r (the hogging permanent moment,
               + tension in the bars; negative = compression); (ΔF)_TH = 26 − 22 f_min / f_y.
               Only with the deck bars A_s over the pier entered (R.pcr); else reported as not checked.
   Simple spans, and continuity with an imported (MIDAS) analysis: unchanged.
   apply(inp, R) -> R with R.fat.cont = { spans, s, x, Mp, Mn, dM, ... } and R.fat.pier (deck bars); steps(add, R, h) the worked steps. */
(function () {
  'use strict';
  const W = window;
  const A10 = 'AASHTO LRFD 10th Ed. ';
  const NAME_S = 'Fatigue I (strand)', NAME_C = 'Fatigue I (concrete, 5.5.3.1)', NAME_B = 'Fatigue I (deck bars, pier, 5.5.3.2)';
  const ix = (R, n) => R.checks.findIndex(c => c.n === n);
  /* envelope(spans, s): the fatigue-truck envelope of span s, per node { x (ft from the span's left support), max, min } (kip-ft per lane, IM in) */
  function envelope(spans, s) {
    const beam = W.PBD.sgBeam(spans, false), i0 = beam.sup[s - 1], i1 = beam.sup[s], x0 = beam.xs[i0], out = [];
    for (let i = i0; i <= i1; i++) out.push({ x: beam.xs[i] - x0, max: beam.MF[i].max, min: beam.MF[i].min });
    return out;
  }
  function at(E, x) {
    if (x <= E[0].x) return { max: E[0].max, min: E[0].min };
    for (let j = 1; j < E.length; j++) if (x <= E[j].x + 1e-9) { const p = E[j - 1], q = E[j], t = (x - p.x) / Math.max(q.x - p.x, 1e-12); return { max: p.max + t * (q.max - p.max), min: p.min + t * (q.min - p.min) }; }
    const z = E[E.length - 1]; return { max: z.max, min: z.min };
  }
  function apply(inp, R) {
    if (!R || R.error || !R.fat || !R.fe || !Array.isArray(R.fe.spans) || R.fe.spans.length < 2 || !Array.isArray(R.grid) || !R.cp || !R.g || !Array.isArray(R.checks)) return R;
    if (!W.PBD || !W.PBD.sgBeam || R.fat.cont) return R;
    const F = R.fat, cp = R.cp, m = inp.mat || {}, fc = +m.fc, df = F.dfFat, gL = +inp.opt.gLLs3 || 0, mLL = R.own && R.own.mLL !== undefined ? R.own.mLL : 1;
    const spans = R.fe.spans, s = R.fe.s, E = envelope(spans, s), Ls = spans[s - 1];
    const nP = +inp.str.Ep / cp.Ecg, fr = 0.095 * Math.sqrt(fc), lim = 0.40 * fc;
    // the span's stations (the engine's grid, x in ft along the design span; the envelope scaled to the analysed span length)
    const rows = R.grid.map(r => {
      const M = at(E, r.x * Ls / R.L), Mp = M.max * df, Mn = M.min * df, dM = Mp - Mn;
      const fbPerm = r.s3Bot + gL * (mLL * r.Mll) / cp.Sbc, ftPerm = r.s1Top;
      const dfb = 1.75 * dM * 12 / cp.Sbc, fbMin = fbPerm - 1.75 * Mp * 12 / cp.Sbc, cr = fbMin < -fr;
      const dfp = (cr ? 1.5 : 1) * nP * dfb;
      const top = 0.5 * ftPerm + 1.75 * Mp * 12 / cp.Stg, bot = 0.5 * fbPerm + 1.75 * Math.max(-Mn, 0) * 12 / cp.Sbc;
      return { x: r.x, Mp, Mn, dM, fbPerm, ftPerm, dfb, fbMin, cr, dfp, top, bot };
    });
    const gS = rows.reduce((a, b) => b.dfp > a.dfp ? b : a), gT = rows.reduce((a, b) => b.top > a.top ? b : a), gB = rows.reduce((a, b) => b.bot > a.bot ? b : a);
    const fatLimit = 18.0;
    const old = { Mfat1: F.Mfat1, dfStrand: F.dfStrand, dc: F.dc, conc: F.conc && { top: F.conc.top, bot: F.conc.bot, v: F.conc.v, dc: F.conc.dc } };
    Object.assign(F, { cont: { spans: spans.slice(), s, gS, gT, gB, nP, old }, fbPerm: gS.fbPerm, dfbFat: gS.dfb, fbMinFat: gS.fbMin, frFat: fr, cracksFat: gS.cr,
      dfStrand: gS.dfp, fatLimit, dc: gS.dfp / fatLimit, ok: gS.dfp <= fatLimit });
    const topG = gT.top >= gB.bot;
    F.conc = Object.assign({}, F.conc, { top: gT.top, topPerm: gT.ftPerm, dTop: 1.75 * gT.Mp * 12 / cp.Stg, xTop: gT.x, bot: gB.bot, botPerm: gB.fbPerm, xBot: gB.x,
      dBot: 1.75 * Math.max(-gB.Mn, 0) * 12 / cp.Sbc, lim, v: topG ? gT.top : gB.bot, x: topG ? gT.x : gB.x, where: topG ? 'top' : 'bottom',
      dc: Math.max(gT.top, gB.bot) / lim, ok: Math.max(gT.top, gB.bot) <= lim });
    let k = ix(R, NAME_S); if (k >= 0) Object.assign(R.checks[k], { v: F.dfStrand, lim: fatLimit, r: F.dc, loc: gS.x, pass: F.ok });
    k = ix(R, NAME_C); if (k >= 0) Object.assign(R.checks[k], { v: F.conc.v, lim, r: F.conc.dc, loc: F.conc.x, pass: F.conc.ok });
    // the deck bars over the pier (5.5.3.2)
    const P = R.pcr, c = R.cont;
    if (c && c.pier) {
      const xs = c.pier.x, M = at(E, xs * Ls / R.L), Mp = M.max * df, Mn = M.min * df, dM = Mp - Mn;
      if (P && P.Icr > 0 && P.As > 0) {
        const kk = P.n * 12 * (P.d - P.x) / P.Icr, Mperm = P.MDC2 + P.MDW + (P.Mr || 0);
        const rng = kk * 1.75 * dM, fmin = kk * (Mperm - 1.75 * Mp), TH = 26 - 22 * fmin / P.fy;
        F.pier = { x: xs, side: c.pier.side, Mp, Mn, dM, n: P.n, d: P.d, xc: P.x, Icr: P.Icr, As: P.As, fy: P.fy, MDC2: P.MDC2, MDW: P.MDW, Mr: P.Mr || 0, Mperm, k: kk, rng, fmin, TH,
          dc: rng / TH, ok: rng <= TH };
        R.checks.push({ n: NAME_B, v: rng, lim: TH, r: rng / TH, loc: xs, u: 'ksi', pass: rng <= TH });
      } else F.pier = { x: xs, side: c.pier.side, Mp, Mn, dM, off: true };
    }
    return R;
  }
  /* steps(add, R, h): the worked steps after the fatigue distribution factor (Stresses tab, worked-stress.js); h = { n, g, ckIx, inp } */
  function steps(add, R, h) {
    const F = R.fat, C = F && F.cont; if (!C) return false;
    const n = h.n, g = h.g, cp = R.cp, inp = h.inp, fc = +inp.mat.fc, S = C.gS, T = C.gT, B = C.gB;
    const unit = `continuous unit, spans ${C.spans.map(v => n(v, 2)).join(' – ')} ft, this span ${C.s}`;
    add({ id: 'fat.cont', label: 'Fatigue truck moments on the continuous unit, one lane, with IM', sym: 'M^{+}_{fat},\\ M^{-}_{fat}', eq: '', sub: '', value: S.Mp / F.dfFat, unit: 'kip-ft', d: 1, ref: A10 + '3.6.1.4.1, 3.6.2.1',
      note: `${unit}: the design truck with a constant 30 ft rear axle spacing, no lane load, moved over the whole unit both ways (the engine's influence lines); at each station the largest positive moment M⁺ and the largest negative M⁻ (a truck in another span), × 1.15. At the station of the governing strand range (x = ${n(S.x, 2)} ft): M⁺ = ${n(S.Mp / F.dfFat, 1)}, M⁻ = ${n(S.Mn / F.dfFat, 1)} kip-ft per lane.` }, S.Mp / F.dfFat);   // no R path: R holds the per-girder values (fat.cont.gS.Mp = DF_fat × this)
    add({ id: 'fat.dM', label: `Fatigue moment range per girder (x = ${n(S.x, 2)} ft)`, sym: '\\Delta M_{fat,g}', eq: 'DF_{fat}(M^{+}_{fat} - M^{-}_{fat})', sub: `${n(F.dfFat, 4)}(${n(S.Mp / F.dfFat, 1)} - (${n(S.Mn / F.dfFat, 1)}))`, value: S.dM, unit: 'kip-ft', d: 1 }, S.dM, 'fat.cont.gS.dM');
    add({ id: 'fat.fbPerm', label: `Bottom fibre, effective prestress + permanent loads (x = ${n(S.x, 2)} ft)`, sym: 'f_{b,perm}', eq: '', sub: '', value: S.fbPerm, unit: 'ksi', d: 3, ref: A10 + '5.5.3.1',
      note: 'The Service III bottom stress of the station (Stresses tab) without its live load: effective prestress, girder, deck, superimposed loads and a positive restraint moment.' }, S.fbPerm, 'fat.fbPerm');
    add({ id: 'fat.dfb', label: 'Bottom fibre stress range from Fatigue I', sym: '\\Delta f_{b}', eq: '\\frac{1.75\\,\\Delta M_{fat,g}\\times 12}{S_{bc}}', sub: `\\frac{1.75(${n(S.dM, 1)})(12)}{${g(cp.Sbc, 0)}}`, value: S.dfb, unit: 'ksi', d: 3, ref: A10 + 'Table 3.4.1-1 (Fatigue I)' }, 1.75 * S.dM * 12 / cp.Sbc, 'fat.dfbFat');
    add({ id: 'fat.fbMin', label: 'Bottom fibre under permanent loads + Fatigue I (positive moment)', sym: 'f_{b,min}', eq: 'f_{b,perm} - \\frac{1.75\\,DF_{fat}M^{+}_{fat}\\times 12}{S_{bc}}', sub: `${n(S.fbPerm, 3)} - \\frac{1.75(${n(S.Mp, 1)})(12)}{${g(cp.Sbc, 0)}}`, value: S.fbMin, unit: 'ksi', d: 3 }, S.fbPerm - 1.75 * S.Mp * 12 / cp.Sbc, 'fat.fbMinFat');
    add({ id: 'fat.fr', label: 'Cracking trigger for the fatigue check', sym: 'f_{r,fat}', eq: '0.095\\sqrt{f^{\\prime}_{c}}', sub: `0.095\\sqrt{${n(fc, 2)}}`, value: F.frFat, unit: 'ksi', d: 3, ref: A10 + '5.5.3.1', note: S.cr ? 'f_b,min < −f_r,fat: the section is taken as cracked (× 1.5 below).' : 'f_b,min ≥ −f_r,fat: uncracked.' }, 0.095 * Math.sqrt(fc), 'fat.frFat');
    add({ id: 'fat.dfs', label: `Strand stress range, the largest over the span (x = ${n(S.x, 2)} ft)`, sym: '\\Delta f_{p}', eq: S.cr ? '1.5\\,\\frac{E_{p}}{E_{c}}\\Delta f_{b}' : '\\frac{E_{p}}{E_{c}}\\Delta f_{b}', sub: `${S.cr ? '1.5' : ''}\\frac{${n(+inp.str.Ep, 0)}}{${n(cp.Ecg, 0)}}(${n(S.dfb, 3)})`, value: S.dfp, unit: 'ksi', d: 2, ref: A10 + '5.5.3.3',
      note: `The engine's approximation (cracked: × 1.5), at every station of the span; the simple-span midspan value was ${n(C.old.dfStrand, 2)} ksi (M_fat,g = ${n(C.old.Mfat1, 1)} kip-ft), not used.` }, (S.cr ? 1.5 : 1) * C.nP * S.dfb, 'fat.dfStrand');
    const kf = h.ckIx(R, NAME_S);
    if (kf >= 0) add({ id: 'fat.r', label: 'Ratio, strand stress range (limit 18 ksi)', sym: 'D/C', eq: '\\frac{\\Delta f_{p}}{18.0}', sub: `\\frac{${n(F.dfStrand, 2)}}{${n(F.fatLimit, 1)}}`, value: R.checks[kf].r, unit: '', d: 3, ok: R.checks[kf].pass, ref: A10 + 'Table 5.5.3.3-1', note: 'Strand radius of curvature ≥ 30 ft (10 ksi applies for sharper deviations).' }, F.dfStrand / F.fatLimit, `checks.${kf}.r`);
    const Cc = F.conc;
    add({ id: 'fat.cTop', label: `Top of the girder: ½(prestress + permanent) + Fatigue I, largest over the span (x = ${n(T.x, 2)} ft)`, sym: 'f_{c,top}', eq: '\\frac{1}{2}f_{t,perm} + \\frac{1.75\\,DF_{fat}M^{+}_{fat}\\times 12}{S_{tg}}', sub: `\\frac{1}{2}(${n(T.ftPerm, 3)}) + \\frac{1.75(${n(T.Mp, 1)})(12)}{${g(cp.Stg, 0)}}`, value: Cc.top, unit: 'ksi', d: 3, ref: A10 + '5.5.3.1',
      note: 'f_t,perm: the Service I top stress of the station without live load (Stresses tab).' }, 0.5 * T.ftPerm + 1.75 * T.Mp * 12 / cp.Stg, 'fat.conc.top');
    add({ id: 'fat.cBot', label: `Bottom of the girder: ½(prestress + permanent) + Fatigue I negative moment, largest over the span (x = ${n(B.x, 2)} ft)`, sym: 'f_{c,bot}', eq: '\\frac{1}{2}f_{b,perm} + \\frac{1.75\\,DF_{fat}|M^{-}_{fat}|\\times 12}{S_{bc}}', sub: `\\frac{1}{2}(${n(B.fbPerm, 3)}) + \\frac{1.75(${n(Math.max(-B.Mn, 0), 1)})(12)}{${g(cp.Sbc, 0)}}`, value: Cc.bot, unit: 'ksi', d: 3, ref: A10 + '5.5.3.1',
      note: 'On the continuous unit the negative fatigue moment (a truck in the next span) compresses the bottom fibre.' }, 0.5 * B.fbPerm + 1.75 * Math.max(-B.Mn, 0) * 12 / cp.Sbc, 'fat.conc.bot');
    add({ id: 'fat.cLim', label: 'Compression limit under Fatigue I', sym: 'f_{c,lim}', eq: '0.40\\,f^{\\prime}_{c}', sub: `0.40(${n(fc, 2)})`, value: Cc.lim, unit: 'ksi', d: 3, ref: A10 + '5.5.3.1' }, 0.40 * fc, 'fat.conc.lim');
    const kc = h.ckIx(R, NAME_C);
    if (kc >= 0) add({ id: 'fat.cr', label: 'Ratio, concrete compression under Fatigue I', sym: 'D/C', eq: '\\frac{\\max(f_{c,top},\\,f_{c,bot})}{0.40f^{\\prime}_{c}}', sub: `\\frac{\\max(${n(Cc.top, 3)},\\,${n(Cc.bot, 3)})}{${n(Cc.lim, 3)}}`, value: R.checks[kc].r, unit: '', d: 3, ok: R.checks[kc].pass }, Math.max(Cc.top, Cc.bot) / Cc.lim, `checks.${kc}.r`);
    const Q = F.pier;
    if (Q && Q.off) add({ id: 'fat.bar', label: `Deck bars over the pier (${Q.side} end): not checked`, sym: '', eq: '', sub: '', value: Q.dM, unit: 'kip-ft', d: 1, ref: A10 + '5.5.3.2', note: 'Enter the deck reinforcement A_s over the pier (Settings, Continuity) to check the fatigue of the deck bars.' }, Q.dM, 'fat.pier.dM');
    else if (Q) {
      add({ id: 'fat.bar.dM', label: `Fatigue moment range per girder at the pier (${Q.side} end)`, sym: '\\Delta M_{fat,pier}', eq: 'DF_{fat}(M^{+}_{fat} - M^{-}_{fat})', sub: `${n(F.dfFat, 4)}(${n(Q.Mp / F.dfFat, 1)} - (${n(Q.Mn / F.dfFat, 1)}))`, value: Q.dM, unit: 'kip-ft', d: 1, ref: A10 + '3.6.1.4.1' }, Q.dM, 'fat.pier.dM');
      add({ id: 'fat.bar.k', label: 'Bar stress per unit moment, cracked section over the pier', sym: 'k', eq: '\\frac{n(d - x)\\times 12}{I_{cr}}', sub: `\\frac{${n(Q.n, 3)}(${n(Q.d, 2)} - ${n(Q.xc, 2)})(12)}{${g(Q.Icr, 0)}}`, value: Q.k, unit: 'ksi per kip-ft', d: 5,
        note: 'The cracked section of the deck crack-control check (5.6.7, the deck bars A_s with the girder; the deck taken as cracked over the pier).' }, Q.n * 12 * (Q.d - Q.xc) / Q.Icr, 'fat.pier.k');
      add({ id: 'fat.bar.rng', label: 'Deck bar stress range, Fatigue I', sym: '\\gamma(\\Delta f)', eq: 'k\\,(1.75)\\,\\Delta M_{fat,pier}', sub: `${n(Q.k, 5)}(1.75)(${n(Q.dM, 1)})`, value: Q.rng, unit: 'ksi', d: 2, ref: A10 + 'Table 3.4.1-1, 5.5.3.2' }, Q.k * 1.75 * Q.dM, 'fat.pier.rng');
      add({ id: 'fat.bar.fmin', label: 'Minimum bar stress, permanent loads with Fatigue I', sym: 'f_{min}', eq: 'k\\,(M_{DC2} + M_{DW} + M_{r} - 1.75\\,DF_{fat}M^{+}_{fat})', sub: `${n(Q.k, 5)}(${n(Q.MDC2, 1)} + ${n(Q.MDW, 1)} + ${n(Q.Mr, 1)} - 1.75(${n(Q.Mp, 1)}))`, value: Q.fmin, unit: 'ksi', d: 2, ref: A10 + '5.5.3.2',
        note: 'Hogging moments as positive values; + tension in the bars.' }, Q.k * (Q.Mperm - 1.75 * Q.Mp), 'fat.pier.fmin');
      add({ id: 'fat.bar.th', label: 'Constant-amplitude fatigue threshold, straight bars', sym: '(\\Delta F)_{TH}', eq: '26 - 22\\frac{f_{min}}{f_{y}}', sub: `26 - 22\\frac{${n(Q.fmin, 2)}}{${n(Q.fy, 1)}}`, value: Q.TH, unit: 'ksi', d: 2, ref: A10 + 'Eq. 5.5.3.2-1' }, 26 - 22 * Q.fmin / Q.fy, 'fat.pier.TH');
      const kb = h.ckIx(R, NAME_B);
      if (kb >= 0) add({ id: 'fat.bar.r', label: 'Ratio, deck bar stress range', sym: 'D/C', eq: '\\frac{\\gamma(\\Delta f)}{(\\Delta F)_{TH}}', sub: `\\frac{${n(Q.rng, 2)}}{${n(Q.TH, 2)}}`, value: R.checks[kb].r, unit: '', d: 3, ok: R.checks[kb].pass }, Q.rng / Q.TH, `checks.${kb}.r`);
    }
    return true;
  }
  W.PSBContFat = { apply, steps, envelope, NAMES: { S: NAME_S, C: NAME_C, B: NAME_B } };
})();
