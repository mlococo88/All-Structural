/* apps/ps-bridge/engine/fatskew.js — LLSH-FAT: the fatigue distribution factor with the skew reduction of the moment factor r_M, as
   shared/lldf.js (lldf.html, the Steel Bridge app) gives it (window.PSBFatSkew). Classic script, no DOM. Created 2026-12-11 (engineer,
   2026-12-11: "Shared: apply r_M"; fixlog/ps-bridge.md LLSH-FAT; CLAUDE.md §4).

   Code (cited, not copied): AASHTO LRFD 10th Ed. (2024) Art. 3.6.1.4.3b (the fatigue truck on one lane: the one-lane distribution factor
   with the multiple presence factor 1.2 removed, C3.6.1.1.2); Art. 4.6.2.2.2e, Tables 4.6.2.2.2e-1 (the skew reduction of the moment
   distribution factors, which the one-lane moment factor carries like the others).

   AN ENGINE CHANGE MADE APP-SIDE (CLAUDE.md §4): the moved engine (pbd-compute.js, verbatim, frozen) takes DF_fat = g_1 / 1.2 with g_1 the
   one-lane moment factor before the skew reduction (interior m1, exterior max(lever, rigid1); NEXT and types f / g theirs). apply(inp, R)
   (engine/holddown.js compute0, directly on the engine result, so every later layer (RIDOT's cases, CFAT, the report) sees it) multiplies
   it by r_M = R.df.skM and works the engine's Fatigue I block again with it (pbd-compute.js, the same equations):
     DF_fat = r_M g_1 / 1.2;  M_fat,g = 1.15 M_fat DF_fat;  Δf_b = 1.75 M_fat,g (12) / S_bc;  f_b,min = f_b,perm − Δf_b, cracked if below
     −0.095 √f'c;  Δf_ps = n Δf_b (× 1.5 cracked) against 18 ksi;  top fibre ½ f_t,perm + 1.75 M_fat,g (12) / S_tg against 0.40 f'c
   and the checks 'Fatigue I (strand)' and 'Fatigue I (concrete, 5.5.3.1)'. R.fat.rM = r_M, R.fat.dfFat0 = the factor before.
   Not changed: r_M = 1 (no skew, or θ < 30° for type (k)), an entered fatigue factor (loads.fatM) or entered distribution factors
   (loads.dfAuto false), the PCI Northeast deck beams (PCI DB 06, engine/pcine.js: R.df.pci).

   apply(inp, R) -> R */
(function () {
  'use strict';
  const W = typeof window !== 'undefined' ? window : globalThis;
  const isNum = v => typeof v === 'number' && isFinite(v);
  function on(inp, R) {
    const df = R && R.df, F = R && R.fat;
    return !!(F && df && inp && inp.loads && inp.loads.dfAuto && !(+inp.loads.fatM > 0) && !df.pci && isNum(df.skM) && df.skM > 0 && df.skM < 1 - 1e-12);
  }
  function apply(inp, R) {
    if (!R || R.error || !on(inp, R)) return R;
    const F = R.fat, cp = R.cp, rM = R.df.skM;
    const dfFat = F.dfFat * rM, Mfat1 = F.Mfat * 1.15 * dfFat, dfbFat = 1.75 * Mfat1 * 12 / cp.Sbc, fbMinFat = F.fbPerm - dfbFat;
    const cracksFat = fbMinFat < -F.frFat, nFat = inp.str.Ep / cp.Ecg, dfStrand = cracksFat ? nFat * dfbFat * 1.5 : nFat * dfbFat;
    const c0 = F.conc, dTop = 1.75 * Mfat1 * 12 / cp.Stg, top = 0.5 * c0.topPerm + dTop, isTop = top >= c0.bot;
    const conc = Object.assign({}, c0, { top, dTop, v: isTop ? top : c0.bot, x: isTop ? R.L / 2 : c0.xBot, where: isTop ? 'top' : 'bottom',
      dc: Math.max(top, c0.bot) / c0.lim, ok: Math.max(top, c0.bot) <= c0.lim });
    R.fat = Object.assign({}, F, { dfFat0: F.dfFat, rM, dfFat, Mfat1, dfbFat, fbMinFat, cracksFat, dfStrand, dc: dfStrand / F.fatLimit, ok: dfStrand <= F.fatLimit, conc });
    const ps = (c, ok) => ('pass' in c ? { pass: ok } : {});
    R.checks = R.checks.map(c => c.n === 'Fatigue I (strand)' ? Object.assign({}, c, { v: dfStrand, r: dfStrand / F.fatLimit }, ps(c, dfStrand <= F.fatLimit))
      : c.n === 'Fatigue I (concrete, 5.5.3.1)' ? Object.assign({}, c, { v: conc.v, r: conc.dc, loc: conc.x }, ps(c, conc.ok)) : c);
    return R;
  }
  W.PSBFatSkew = { apply, on };
})();
