#!/usr/bin/env node
// Retaining Wall Designer against a published worked example (verification run 2026-12-13, RW-2; test only, nothing in the tool changed).
// Source: FHWA HI-98-032, "LRFD for Highway Bridge Substructures" Reference Manual (NHI 13068, 2001; AASHTO LRFD 1st Ed. with interims),
//   §11.4 (cantilever retaining wall on a spread footing by LRFD and ASD), which uses the loads of §4.7 (pp. 4-49 to 4-55) and the
//   foundation checks of §8.5, worked in Appendix B.6 (Tables 8-10 to 8-17). Numbers and citations only; nothing copied.
// Wall: stem 4.5 m (0.3 m top, 0.5 m at the base), footing 3.0 m x 0.5 m, toe 0.5 m, heel 2.0 m, H = 5.0 m; concrete 23.544 kN/m3; backfill
//   18.835 kN/m3, phi 31 deg, level; Coulomb k_a = 0.29 with delta = 31 deg; LS h_eq = 0.907 m. Entered here in the tool's units
//   (1 m = 3.28084 ft, 1 kN/m3 = 6.36588 pcf), AASHTO basis, Coulomb, delta 31 deg, LS h_eq manual. Sliding: the example's clay rule
//   (10th Ed. Fig. 10.6.3.4-1 / 1st Ed. Fig. A10.6.3.3-1: the lesser of c and half the normal stress; c governs nowhere) is entered as a base
//   friction tan(delta_b) = 0.5 with phi_tau 0.85 (the example's factor). Bearing resistance q_R = 282 kPa is entered (the example's value).
// Results (A = the example, T = the tool; kN/m and kN-m/m):
//   Unfactored, MATCH: footing W3 35.3 / T 35.32; stem W1 + W2 42.4 / 42.38; soil on the heel P_EV 169.5 / 169.52 (arm 2.0 m both); LS over
//     the heel P_LSV 34.2 / 34.17; footing moment 53.0 / 52.97; soil moment 339.0 / 339.0; k_a (Coulomb, delta 31) 0.29 / 0.2869;
//     P_a = 0.5 k_a gamma H^2: 68.3 / 67.56 (k_a rounding, -1.1 %), at H/3 both; LS lateral k_a gamma h_eq H: 24.8 / 24.51.
//   Explained differences:
//   (1) Stem moment about the toe: A 33.7 (front face battered, back face vertical), T 29.84 (the tool's stem has a vertical front face
//       and a battered back face; same area, centroid 0.091 m nearer the toe). Geometry convention.
//   (2) The LS lateral thrust: the example inclines it at delta (horizontal 21.3, vertical 12.8); the tool applies it horizontally
//       (AASHTO LRFD 10th Ed. 3.11.6.4, Eq. 3.11.6.4-1 gives a horizontal pressure): 24.51 horizontal, no vertical part. Conservative.
//   (3) Strength I-a (sliding, eccentricity): the example factors the vertical earth-thrust component by gamma_EH = 1.50 (52.8); the tool by
//       the minimum 0.90 (engineer's decision RWBK, 2026-11-07, conservative). With (2) and (3): V A 314.6, T 270.8; M_h A 240.2, T 252.0;
//       e A 0.22 m, T 0.556 m (both within B/4 = 0.75 m). Rebuilt from the tool's own components with the example's conventions
//       (LS at delta, P_av x 1.50): V 313.7 (A 314.6), M_h 236.7 (A 240.2); the rest is k_a rounding and (1).
//   (4) Sliding: A phi Q = 0.85(314.6/2) = 133.8 >= H 125.2 (o.k.); T 0.85(270.8)(0.5) = 115.1 < H 129.8 (DCR 1.13, fails): the same
//       resistance rule, applied to the tool's smaller minimum vertical load (3) and larger horizontal LS (2). The tool's verdict follows
//       its own (conservative) conventions; not a calculation error.
//   (5) Bearing, Strength I-b: A V 461.0 (incl. the LS vertical part 22.4), q = V/2X_o = 158 kPa; T V 438.0, B' = B - 2e = 2.673 m,
//       q 163.8 kPa (both below q_R 282). V A - 22.4 = 438.6 vs T 438.0 (k_a rounding). The tool's q is 3.7 % higher (its e is larger).
// Not compared: settlement (not in the tool), Strength IV and Service I (the tool rates Strength I max / min for bearing), the nominal
// bearing resistance (entered), ASD factors of safety. The structural ACI design of the wall is not in this example (X-4).
//   node tests/smoke/retaining-wall-published.mjs
import path from 'path';
import { openPage, REPO } from '../lib.mjs';

let fails = 0; const ok = (c, m) => { console.log((c ? '  ok   ' : '  FAIL ') + m); if (!c) fails++; };
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${(+a).toFixed(4)} vs ${b} (tol ${tol})`);
const { b, p, errs } = await openPage(path.join(REPO, 'Retaining Wall Designer.html'));
await p.waitForTimeout(2500);
const r = await p.evaluate(() => {
  const M = 3.28084, KN3 = 6.365882;
  const I = getInputs();
  Object.assign(I, { Hs: 4.5 * M, tf: 0.5 * M * 12, Lt: 0.5 * M, Lh: 2.0 * M, ts_top: 0.3 * M * 12, ts_bot: 0.5 * M * 12, gamma_s: 18.835 * KN3, gamma_c: 23.544 * KN3,
    phi: 31, beta: 0, q_sur: 0, basis: 'AASHTO', inclPassive: false, useShearKey: false, h_proj: 0 });
  Object.assign(I.aashto, { ep_method: 'coulomb', ep_cond: 'active', delta: 31, batter: 0, ll_surcharge: true, heq_mode: 'manual', heq: 0.907 * M, eta: 1,
    phi_tau: 0.85, base_fric: 'manual', delta_b: Math.atan(0.5) * 180 / Math.PI, ecc_limit: 'b4', qn_mode: 'manual', qR: 282 * 20.885434 });
  const R = calcAll(I), a = R.aashtoR || {};
  const pick = ks => Object.fromEntries(ks.map(k => [k, R[k]]));
  return { fatal: R.fatal, errors: R.errors, ...pick(['Ka', 'Wftg', 'Wstem', 'Wsoil', 'Pa_tri', 'Pa_tri_h', 'Pa_tri_v', 'y_Pa', 'Ms_ftg', 'Ms_stem', 'Ms_soil', 'x_soil', 'B']),
    a: Object.fromEntries(['P_LS', 'y_LS', 'V_LS_v', 'V_str_min', 'Mo_str', 'Mr_str_min', 'e_A', 'e_limit', 'H_drive_str', 'R_tau', 'sliding_dcr', 'V_str_max', 'e_brg', 'B_eff', 'q_ult_A', 'q_R_A'].map(k => [k, a[k]])) };
});
const KNM = 0.0145939, KNMM = 0.00444822, KPA = 0.0478803, FT = 0.3048;   // lb/ft -> kN/m; lb-ft/ft -> kN-m/m; psf -> kPa; ft -> m
ok(!r.fatal && !(r.errors || []).length, 'no input errors');
console.log('Unfactored components (HI-98-032 Tables 4-14 / 8-10, 8-12):');
near(r.Wftg * KNM, 35.3, 0.05, 'footing W3'); near(r.Wstem * KNM, 42.4, 0.05, 'stem W1 + W2'); near(r.Wsoil * KNM, 169.5, 0.05, 'soil on the heel P_EV');
near(r.x_soil * FT, 2.0, 1e-4, 'P_EV arm'); near(r.Ms_ftg * KNMM, 53.0, 0.05, 'footing moment'); near(r.Ms_soil * KNMM, 339.0, 0.1, 'soil moment');
near(r.Ka, 0.29, 0.004, 'Coulomb k_a (delta 31)'); near(r.Ka, 0.28694, 5e-5, 'k_a, tool');
near(r.Pa_tri * KNM, 68.3 * r.Ka / 0.29, 0.1, 'P_a = the example\'s 68.3 scaled by the k_a rounding'); near(r.y_Pa * FT, 5.0 / 3, 1e-4, 'P_a at H/3');
near(r.Pa_tri_h * KNM, 57.91, 0.01, 'P_ah, tool (A 58.6)'); near(r.Pa_tri_v * KNM, 34.79, 0.01, 'P_av, tool (A 35.2)');
near(r.a.V_LS_v * KNM, 34.2, 0.05, 'LS over the heel P_LSV'); near(r.a.P_LS * KNM, 24.8 * r.Ka / 0.29, 0.05, 'LS lateral thrust (A 24.8 x k_a ratio)');
near(r.Ms_stem * KNMM, 29.84, 0.01, 'stem moment, tool (back face battered; A 33.7 with the front face battered)');
console.log('Strength I-a, eccentricity and sliding (Tables 8-15, 8-17):');
near(r.a.V_str_min * KNM, 270.76, 0.01, 'V, tool (A 314.6: P_av x 1.50 and the LS vertical part)'); near(r.a.Mo_str * KNMM, 252.0, 0.05, 'M_h, tool (A 240.2)');
near(r.a.e_A * FT, 0.5563, 0.0005, 'e, tool (A 0.22 m)'); ok(Math.abs(r.a.e_A) <= r.a.e_limit, 'e <= B/4 = 0.75 m (both)');
const Pav = r.Pa_tri_v * KNM, PLS = r.a.P_LS * KNM, d31 = 31 * Math.PI / 180;
const Vx = 0.9 * (r.Wftg + r.Wstem) * KNM + r.Wsoil * KNM + 1.75 * PLS * Math.sin(d31) + 1.5 * Pav;
near(Vx, 314.6, 1.0, 'V rebuilt from the tool\'s components with the example\'s conventions vs 314.6');
const Mhx = 1.5 * r.Pa_tri_h * KNM * r.y_Pa * FT + 1.75 * PLS * Math.cos(d31) * 2.5;
near(Mhx, 240.2, 4.0, 'M_h rebuilt (LS at delta) vs 240.2 (k_a rounding)');
near(r.a.H_drive_str * KNM, 129.75, 0.01, 'H, tool (A 125.2)'); near(r.a.R_tau * KNM, 0.85 * 0.5 * r.a.V_str_min * KNM, 1e-6, 'phi_tau V tan(delta_b) = 0.85 V / 2 (the example\'s rule)');
near(r.a.sliding_dcr, 1.1276, 0.0005, 'sliding DCR, tool (the example 125.2 / 133.8 = 0.94)');
console.log('Strength I-b, bearing (Table 8-16):');
near(r.a.V_str_max * KNM, 461.0 - 22.4, 1.0, 'V, tool vs the example less the LS vertical part');
near(r.a.B_eff * FT, 2.673, 0.001, 'B\' = B - 2e, tool (A 2 X_o = 2.92 m)'); near(r.a.q_ult_A * KPA, 163.8, 0.1, 'q, tool (A 158 kPa)');
ok(r.a.q_ult_A <= r.a.q_R_A, 'q <= q_R = 282 kPa (both)');
ok(!errs.length, 'no console errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
await b.close();
console.log(fails ? `${fails} FAILED` : 'all ok');
process.exit(fails ? 1 : 0);
