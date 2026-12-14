/* shared/aashto-hook.js — AASHTO LRFD 10th Ed. hooked-bar development length l_dh (window.SharedAashtoHook).
   Classic script, no DOM. Created 2026-12-13 (X-5, engineer approval 2026-12-13): moved verbatim from the AASHTO branch of calcHook in
   the Rebar Development frame of Concrete Beam Capacity.html (the ACI Rebar app embedded there; RBDX #14/#18 doubling of #1939 included).
   The only edit replaces that function's reads of the page's input (inp) and factor (f) objects with named arguments, in the same
   arithmetic order, so its results are unchanged (tests/engine/shared-aashto-hook.test.mjs compares it with the code it replaced).
   Loaded by Concrete Beam Capacity.html (Rebar Development frame) and by Prestressed Bridge Design (apps/ps-bridge, l_dh of the PCI
   Northeast deck beams, through a wrapper; the frozen engine files are not changed). fixlog/shared-aashto-hook.md.

   ldh(o) — l_dh = l_d + R + d_b/2 (Eq. 5.10.8.2.4a-1), not less than 8 d_b and 6 in, with l_d from Eqs. 5.10.8.2.1a-1 and -2 and the
   force developed by the hook F_h = d_b R v f'c (Eq. 5.10.8.2.4a-2), v for a CTT node (Table 5.8.2.5.3a-1: 0.85 - f'c/20, 0.45 to
   0.65). No 12 in minimum on l_d (that applies to straight bars). R: the entered bend radius to the bar centroid, else the minimum
   standard bend R = D/2 + d_b/2 with D from Table 5.10.2.3-1 (6 d_b #3-#8, 8 d_b #9-#11, 10 d_b #14-#18). Modification factors
   (5.10.8.2.1b, 5.10.8.2.1c): lambda_rl as for straight bars, lambda_cf = 1.2 for coated hooked bars, lambda_rl lambda_cf <= 1.7.
   5.10.8.2.4b (#11 and smaller): with the tie details, k_tr = 0 (lambda_rc0) and l_dh x 0.8. #14 and #18 (outside 5.10.8.2.4, validated
   for #11 and smaller): l_dh of Eq. 5.10.8.2.4a-1 doubled, per the 10th Ed. commentary C5.10.8.2.4 (after ACI 318-19), then the minimums.

   Arguments (kip, in, ksi):
     db, Ab          bar diameter (in) and area (in^2); barNum the bar number (#3 ... #18)
     fc              f'c used by AASHTO (ksi; the caller applies the 15 ksi, or 10 ksi lightweight, limit of 5.10.8.2.1)
     fc4             f'c^0.25 of that f'c
     fy, excess      f_y (ksi) and lambda_er (1.0 = no excess-reinforcement reduction)
     lambda          concrete density factor (5.4.2.8), 1.0 for normal weight
     lamRl           lambda_rl (1.3 top bar, else 1.0)
     coated          true: epoxy-coated hooked bar (lambda_cf = 1.2)
     lamRc, lamRcRaw   lambda_rc (bounded 0.3 to 1.0) and its unbounded value, with the caller's k_tr
     lamRc0, lamRc0Raw the same with k_tr = 0 (used with the tie reduction)
     confined        true: the 5.10.8.2.4b tie details are provided (ignored for #14 and #18)
     R               an entered bend radius to the bar centroid (in); NaN, null or <= 0: the minimum standard bend
   Returns { Dmin, Rmin, Rentered, R, v_raw, v, Fh, cf, rlcf, ties, conf, big, lam_rc_h, lam_rc_h_raw, num, den, ldb, ld, ldh_eq,
             ldh_calc, min1, min2, ldh, gov } with gov "calc" | "8db" | "6in". */
(function () {
  'use strict';
  function ldh(o) {
    const db = o.db, bigHook = o.barNum > 11;
    const Dmin = o.barNum<=8 ? 6 : (o.barNum<=11 ? 8 : 10);
    const Rmin = (Dmin/2 + 0.5)*db;
    const Rin = parseFloat(o.R);
    const Rentered = isFinite(Rin) && Rin>0;
    const R = Rentered ? Rin : Rmin;
    const v_raw = 0.85 - o.fc/20;
    const v = Math.max(0.45, Math.min(0.65, v_raw));
    const Fh = db*R*v*o.fc;
    const cf = o.coated?1.2:1.0;
    const rlcf = Math.min(o.lamRl*cf, 1.7);
    const ties = o.confined && !bigHook;   // as before: the value of the input (boolean)
    const conf = ties ? 0.8 : 1.0;
    const lam_rc_h = ties ? o.lamRc0 : o.lamRc;
    const lam_rc_h_raw = ties ? o.lamRc0Raw : o.lamRcRaw;
    const num = o.excess*o.fy - Fh/o.Ab;                 // stress left for the straight portion (ksi)
    const den = 1.97*o.lambda*o.fc4;
    const ldb = 0.17*db*Math.pow(Math.max(num,0)/den, 2);  // num <= 0: the hook alone develops the bar, l_db = 0
    const ld = ldb*rlcf*lam_rc_h;
    const ldh_eq = ld + R + db/2;
    const big = bigHook ? 2.0 : 1.0;
    const ldh_calc = ldh_eq*conf*big;
    const min1=8*db, min2=6;
    const ldh=Math.max(ldh_calc,min1,min2);
    return {Dmin,Rmin,Rentered,R,v_raw,v,Fh,cf,rlcf,ties,conf,big,lam_rc_h,lam_rc_h_raw,num,den,ldb,ld,ldh_eq,
            ldh_calc,min1,min2,ldh,gov: ldh===ldh_calc?"calc":(ldh===min1?"8db":"6in")};
  }
  window.SharedAashtoHook = Object.freeze({ ldh });
})();
