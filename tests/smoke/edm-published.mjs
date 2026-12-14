#!/usr/bin/env node
// Elastomeric Bearing Design Module: computeEDM() checked against two published worked examples (verification run 2026-12-08, pending item
// "Verification against published worked examples"). Headless Chromium, file://. Sources (local copies; cited, numbers only, no text copied):
//   FHWA-NHI-15-058, "LRFD for Highway Bridge Superstructures - Design Examples" (Aug. 2015; AASHTO LRFD 7th Ed. 2014 with 2015 interims):
//   [A] Steel Bridge Design Example, Design Step 6 (abutment expansion bearing, steel-reinforced, Method A), pp. 6-2 to 6-13.
//   [B] Prestressed Concrete Bridge Design Example, Design Step 6.1 (interior girder at the intermediate pier, fixed, Method B), pp. 6-4 to 6-13.
// The app is AASHTO LRFD 10th Ed. (2024); Arts. 14.7.5 / 14.7.6 are the same as in the 7th Ed. for every value compared, except as noted.
//
// [A] Inputs: L 14 x W 15 in, 8 interior layers 0.375 in, covers 0.25 in, 9 laminates 0.1196 in (Fy 50 ksi), 50 durometer: G 0.095-0.130 ksi
//     (least favourable value per check, entered as GminA / GmaxA), a_cr 0.25; Service I P_DL 78.4, P_LL+IM 110.4 kip; contraction 0.636 in x
//     gamma_TU 1.20 = 0.763 in; transverse connection force 0.15 P_DL (Zone 1, gamma_EQ 0), two bolts.
//     Published -> app (by hand): S_int 9.66 -> 14x15/(2x0.375x29) = 9.655; S^2/n 10.4 (n = 8 + 1/2 + 1/2 = 9) -> 10.36; sigma_d 0.373, sigma_L 0.526,
//     sigma_s 0.899 ksi -> same; 1.25 G S = 1.14 ksi (G 0.095) -> 1.147 (the example's value is truncated); h_rt 3.50 in; 2 Delta_s 1.53 in;
//     h_total = 3.50 + 9 x 0.1196 = 4.5764 in <= min(L, W)/3 = 4.67 in; h_s svc = 3 h_ri sigma_s / Fy = 0.0202 in; h_s fat = 2 h_ri sigma_L / 24
//     = 0.0164 in; H_EQ = 0.15 x 78.4 = 11.8 kip, 5.9 kip per bolt. All match to the example's rounding.
//     Differences (explained): (1) compressive deflection: the example reads the strains from the design chart (Fig. C14.7.6.3.3-1: interior
//     0.025 LL / 0.015 DL, covers 0.0225 / 0.015) and sums covers + interior layers: delta_L 0.086, delta_d 0.052, creep 0.013, total 0.151 in.
//     The app uses the linear Eq. C14.7.5.3.6-1, eps = sigma/(4.8 G S^2) with G = 0.095, and (since EDCOV, 2026-12-08, engineer decision) sums
//     covers + interior layers as the example does, each cover with its own shape factor S_c = 14x15/(2x0.25x29) = 14.48: delta_L 0.0398,
//     delta_d 0.0283, delta_lt 0.0354 in (before EDCOV, interior layers only: 0.0371 / 0.0263 / 0.0329); per-layer eps(DL+LL) 0.0211 <= 0.09
//     (example 0.04 from the chart). Both strain methods are allowed by C14.7.5.3.6 (which notes they diverge for S > 6), so the app's deflections
//     stay below the example's chart values; the layers summed now match the example.
//     (2) Cover limit: 7th Ed. 0.7 h_ri = 0.26 in; 10th Ed. max(0.7 h_ri, 5/16 in) = 0.3125 in (edition); both pass with 0.25 in.
//     (3) Method A has no rotation check since 2009 (both): the app shows the pre-2009 uplift ratio as information only.
// [B] Inputs: L 7.5 x W 24 in, 2 interior layers 0.5 in, covers 0.25 in, laminates 0.120 in (Fy 36 ksi), G 0.150 ksi; Service I P_DL 160.6,
//     P_LL 129.9 kip; theta_st 0.005 rad (the example's allowance, entered as the AASHTO tolerance), theta_cy 0.000944 rad; fixed (Delta_s 0);
//     deck fixed against translation (Eq. 14.7.5.3.4-5); pad vulcanized to the sole and masonry plates (the example's note 5), so the covers
//     are bonded on both faces and n stays 2 (the example uses n = 2).
//     Published -> app: S 5.71 -> 5.714; sigma_st 0.892, sigma_cy 0.722 ksi; gamma_a,st 1.45, gamma_a,cy 1.18; gamma_r,st 0.281, gamma_r,cy 0.0531;
//     combined (about L) 3.89 <= 5.0; gamma_a,st 1.45 <= 3.0; stability A 0.301, B 0.321, A - B < 0: stable; h_s svc 0.067, fat 0.030 in;
//     total height 2(0.25) + 2(0.5) + 3(0.120) = 1.86 in. All match.
//     Differences (explained): (1) G tolerance: the example uses the nominal G = 0.150; the app's default applies the +/-15 % M 251 tolerance
//     (G_min 0.1275 for the axial strains, gamma_a,st 1.71), so the run below sets the tolerance to 0 to compare (assumption).
//     (2) Transverse rotation: the example checks rotation about the transverse axis only. Owner AASHTO (engineer decision EL-1, 2026-12-13,
//     AASHTO LRFD 10th Ed. 14.4.2.1): the 0.005 rad allowance is always added about L, and about W only when a non-zero transverse design
//     rotation is entered. The example has none (theta_t = 0), so gamma_r,W = 0 and combined W = 1.4535 + 0 + 1.75 x 1.1813 = 3.52 < 3.89 (L
//     governs): the app's verdict is OK, as the example's. (Before EL-1, the allowance was also added about W: gamma_r,W = 0.5 (24/0.5)^2
//     (0.005/2) = 2.88, combined W 6.40 > 5.0, FAIL.) A second run with theta_t = 0.001 rad checks that it is then added about W. (3) The example's hs minimum 0.0625 in (M 251 of its time); the app's AASHTO minimum 0.0747 in; 0.120 passes both.
//   node tests/smoke/edm-published.mjs
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';

const t0 = Date.now(); let n = 0; const ok = m => { n++; console.log('  ok  ', m); };
const near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m}: ${a} vs ${b} (tol ${t})`);
const { b, p, errs } = await openPage(path.join(REPO, 'elastomeric_design_module.html'));
try {
  await p.waitForFunction(() => typeof S === 'object' && LAST && window.katex);
  const run = o => p.evaluate(o => {
    S = defaultState(); S.owner = 'AASHTO'; S.padType = 'rectRein'; S.method = o.method;
    Object.assign(S.geom, o.geom); Object.assign(S.mat, o.mat); Object.assign(S.loads, o.loads); Object.assign(S.tog, o.tog); Object.assign(S.coef, o.coef);
    if (o.anch) Object.assign(S.anch, o.anch);
    S.ui.tab = 'tab-des'; EDR.on = false; recalc();
    const R = LAST, d = id => (R.dash.find(x => x.id === id) || {});
    return { R: JSON.parse(JSON.stringify(R)), nB: R.nB, dash: Object.fromEntries(R.dash.map(x => [x.id, { dc: x.dc, pass: x.pass }])), anch: R.anch ? JSON.parse(JSON.stringify(R.anch)) : null, nInErr: R.nInErr };
  }, o);

  // [A] FHWA-NHI-15-058 steel example, Design Step 6, Method A
  const A = await run({ method: 'A', geom: { L: 14, W: 15, hri: 0.375, nLayer: 8, cover: 0.25, tSteel: 0.1196, edge: 0.25 }, mat: { G: 0.095, Fy: 50 },
    loads: { Pdl: 78.4, Pll: 110.4, thetaProfile: 0, thetaDL: 0, thetaLL: 0.0121, thetaCamber: 0, thetaTrans: 0, seatSlope: 0, deltaS: 1.2 * 0.636, deltaScy: 0, Pmin: 0 },
    tog: { rotTol: 0.005, combLimit: 5.0, hsMin: 0.0747, exteriorCheck: false, anchored: true }, coef: { GminA: 0.095, GmaxA: 0.130, acr: 0.25 },
    anch: { on: true, nb: 2, dia: 1.0, eqMode: 'z1', As: 0.04, gEQ: 0, Tup: 0 } });
  const a = A.R;
  assert.equal(A.nInErr, 0, 'no input errors');
  near(a.S, 9.66, 0.005, 'S_int (pub 9.66)'); near(a.S, 14 * 15 / (2 * 0.375 * 29), 1e-9, 'S_int by hand');
  assert.equal(a.appA.nA, 9, 'n for S²/n = 8 + ½ + ½'); near(a.appA.S2n, 10.4, 0.05, 'S²/n (pub 10.4)'); assert.equal(A.dash.appA.pass, true);
  near(a.sigDL, 0.373, 0.0005, 'σ_d (pub 0.373)'); near(a.sigLL, 0.526, 0.0005, 'σ_L (pub 0.526)'); near(a.sigTL, 0.899, 0.0005, 'σ_s (pub 0.899)');
  near(a.methodA.sigGS, 1.14, 0.01, '1.25 G S (pub 1.14, truncated)'); near(a.methodA.sigGS, 1.25 * 0.095 * a.S, 1e-9, '1.25 G_min S by hand');
  near(A.dash.sigA.dc, 0.899 / 1.1465, 0.001, 'σ_s / min(1.25GS, 1.25)'); assert.equal(A.dash.sigA.pass, true);
  near(a.hrt, 3.5, 1e-9, 'h_rt (pub 3.50)'); near(A.dash.shearA.dc * a.hrt, 1.53, 0.005, '2Δs (pub 1.53)'); assert.equal(A.dash.shearA.pass, true);
  near(a.stabT.hTot, 4.5764, 1e-6, 'h_total (pub 4.5764)'); near(a.stabT.lim, 4.67, 0.005, 'min(L, W)/3 (pub 4.67)'); assert.equal(A.dash.stabA.pass, true);
  near(a.reinf.hsService, 0.0202, 0.00005, 'h_s service (pub 0.0202)'); near(a.reinf.hsFatigue, 0.0164, 0.00005, 'h_s fatigue (pub 0.0164)'); assert.equal(A.dash.reinfA.pass, true);
  near(A.anch.Heq, 11.8, 0.05, 'H_EQ = 0.15 P_DL (pub 11.8)'); near(A.anch.vEq, 5.9, 0.05, 'per bolt (pub 5.9)');
  ok(`[A] Method A: S ${a.S.toFixed(3)}, S²/n ${a.appA.S2n.toFixed(2)}, σ_s ${a.sigTL.toFixed(3)} ≤ 1.25GS ${a.methodA.sigGS.toFixed(3)}, h_total ${a.stabT.hTot.toFixed(4)}, h_s ${a.reinf.hsService.toFixed(4)} / ${a.reinf.hsFatigue.toFixed(4)}, H_EQ ${A.anch.Heq.toFixed(2)} kip: match`);
  // explained differences, pinned to the app's values
  // EDCOV: covers + interior layers, as the example (pub 0.086 / 0.052 / 0.065 from the chart strains); the strain values differ (linear Eq. C14.7.5.3.6-1)
  const Sc = 14 * 15 / (2 * 0.25 * 29), kc = 4.8 * 0.095 * Sc * Sc, kI = 4.8 * 0.095 * a.S * a.S;
  near(a.defl.Sc, 14.48, 0.005, 'S_c cover (Eq. 14.7.5.1-1, h = 0.25)'); assert.equal(a.defl.nC, 2, 'two cover layers');
  near(a.defl.dL, 0.526 / kI * 3.0 + 2 * 0.526 / kc * 0.25, 0.0001, 'δ_L by hand (interior + covers)'); near(a.defl.dL, 0.0398, 0.0001, 'δ_L app 0.0398 (was 0.0371)');
  near(a.defl.dD, 0.0283, 0.0001, 'δ_d app (pub 0.052; was 0.0263)'); near(a.defl.dLT, 0.0354, 0.0001, 'δ_lt app (pub δ_d + creep 0.065; was 0.0329)');
  near(a.defl.eTL, 0.899 / (4.8 * 0.095 * a.S * a.S), 1e-4, 'ε(DL+LL) per layer'); assert.equal(A.dash.deflA.pass, true);
  near(a.coverMax, 0.3125, 1e-9, '10th Ed. cover limit (7th Ed. 0.26)');
  ok(`[A] explained differences pinned: δ_L ${a.defl.dL.toFixed(4)} / δ_d ${a.defl.dD.toFixed(4)} in (linear Eq. C14.7.5.3.6-1, interior + cover layers as the example; the example uses the chart), cover limit 0.3125 (10th Ed.)`);

  // [B] FHWA-NHI-15-058 prestressed example, Design Step 6.1, Method B
  const B = await run({ method: 'B', geom: { L: 7.5, W: 24, hri: 0.5, nLayer: 2, cover: 0.25, tSteel: 0.12, edge: 0.25 }, mat: { G: 0.150, Fy: 36 },
    loads: { Pdl: 160.6, Pll: 129.9, thetaProfile: 0, thetaDL: 0, thetaLL: 0.000944, thetaCamber: 0, thetaTrans: 0, seatSlope: 0, deltaS: 0, deltaScy: 0, Pmin: 0 },
    tog: { rotTol: 0.005, combLimit: 5.0, hsMin: 0.0747, fixedShear: true, bonded: true, exteriorCheck: false, anchored: true }, coef: { GvarB: 0 } });
  const s = B.R.strain, r = B.R;
  assert.equal(B.nInErr, 0, 'no input errors');
  near(r.S, 5.71, 0.005, 'S_i (pub 5.71)'); assert.equal(B.nB.nB, 2, 'n = 2 (covers bonded on both faces)');
  near(r.sigDL, 0.892, 0.0005, 'σ_s,st (pub 0.892)'); near(r.sigLL, 0.722, 0.0005, 'σ_s,cy (pub 0.722)');
  near(s.ga_st, 1.45, 0.01, 'γ_a,st (pub 1.45, truncated: 1.4 x 0.8922 / (0.150 x 5.714) = 1.457)'); near(s.ga_cy, 1.18, 0.005, 'γ_a,cy (pub 1.18)');
  near(s.gr_st, 0.281, 0.0005, 'γ_r,st (pub 0.281)'); near(s.gr_cy, 0.0531, 0.00005, 'γ_r,cy (pub 0.0531)');
  near(s.gs_st + s.gs_cy, 0, 0, 'γ_s (fixed bearing)'); near(s.combinedL, 3.89, 0.01, 'combined about L (pub 3.89)');
  assert.ok(B.dash.gast.pass, 'γ_a,st ≤ 3.0');
  near(r.stab.Ac, 0.301, 0.0005, 'stability A (pub 0.301)'); near(r.stab.Bc, 0.321, 0.0005, 'stability B (pub 0.321)');
  assert.equal(r.stab.swapped, false); assert.ok(r.stab.Ac - r.stab.Bc < 0 && r.stab.alt.Ac - r.stab.alt.Bc < 0, 'A − B ≤ 0 both orientations: stable'); assert.equal(B.dash.stab.pass, true);
  near(r.reinf.hsService, 0.067, 0.0005, 'h_s service (pub 0.067)'); near(r.reinf.hsFatigue, 0.030, 0.0005, 'h_s fatigue (pub 0.030)');
  near(r.stabT.hTot, 1.86, 1e-9, 'total height (pub 1.86)'); near(r.hrt, 1.5, 1e-9, 'h_rt 1.5');
  ok(`[B] Method B: S ${r.S.toFixed(3)}, γ_a ${s.ga_st.toFixed(3)} / ${s.ga_cy.toFixed(3)}, γ_r ${s.gr_st.toFixed(4)} / ${s.gr_cy.toFixed(4)}, combined (L) ${s.combinedL.toFixed(3)}, A ${r.stab.Ac.toFixed(3)} B ${r.stab.Bc.toFixed(3)}, h_s ${r.reinf.hsService.toFixed(4)} / ${r.reinf.hsFatigue.toFixed(4)}: match`);
  // EL-1 (engineer 2026-12-13): owner AASHTO, θ_tol about W only with a non-zero transverse design rotation; the example has θ_t = 0 (was: EDOW, also about W, 6.40 FAIL)
  near(r.rot.tolW, 0, 0, 'θ_tol,W = 0 (θ_t = 0)'); near(s.grW_st, 0, 0, 'γ_r,st about W = 0'); near(s.combinedW, 1.4 * 0.892222 / (0.150 * r.S) + 1.75 * s.ga_cy, 0.001, 'combined about W by hand');
  near(s.combinedW, 3.52, 0.005, 'combined about W 3.52'); near(s.combined, s.combinedL, 0, 'L governs (3.89)');
  assert.equal(B.dash.comb.pass, true, 'app OK, as the example (was FAIL before EL-1)');
  ok(`[B] EL-1: θ_t = 0 → no θ_tol about W, combined W ${s.combinedW.toFixed(3)}, L ${s.combinedL.toFixed(3)} ≤ 5.0: OK as the example (before EL-1: 6.40 FAIL)`);
  // EL-1: with a non-zero transverse design rotation the allowance is added about W as well
  const B3 = await run({ method: 'B', geom: { L: 7.5, W: 24, hri: 0.5, nLayer: 2, cover: 0.25, tSteel: 0.12, edge: 0.25 }, mat: { G: 0.150, Fy: 36 },
    loads: { Pdl: 160.6, Pll: 129.9, thetaProfile: 0, thetaDL: 0, thetaLL: 0.000944, thetaCamber: 0, thetaTrans: 0.001, seatSlope: 0, deltaS: 0, deltaScy: 0, Pmin: 0 },
    tog: { rotTol: 0.005, combLimit: 5.0, hsMin: 0.0747, fixedShear: true, bonded: true, exteriorCheck: false, anchored: true }, coef: { GvarB: 0 } });
  near(B3.R.rot.tolW, 0.005, 1e-12, 'θ_tol,W = 0.005 (θ_t = 0.001)'); near(B3.R.rot.thTransW, 0.006, 1e-12, 'θ_t,W = 0.001 + 0.005');
  near(B3.R.strain.grW_st, 0.5 * Math.pow(24 / 0.5, 2) * 0.006 / 2, 1e-9, 'γ_r,st about W = 3.456'); assert.equal(B3.dash.comb.pass, false, 'combined about W > 5.0');
  ok(`[B] EL-1: θ_t = 0.001 → θ_tol added about W, γ_r,W ${B3.R.strain.grW_st.toFixed(3)}, combined W ${B3.R.strain.combinedW.toFixed(3)}`);
  // explained difference: the app's default ±15 % G tolerance (G_min for the axial strain)
  const B2 = await run({ method: 'B', geom: { L: 7.5, W: 24, hri: 0.5, nLayer: 2, cover: 0.25, tSteel: 0.12, edge: 0.25 }, mat: { G: 0.150, Fy: 36 },
    loads: { Pdl: 160.6, Pll: 129.9, thetaProfile: 0, thetaDL: 0, thetaLL: 0.000944, thetaCamber: 0, thetaTrans: 0, seatSlope: 0, deltaS: 0, deltaScy: 0, Pmin: 0 },
    tog: { rotTol: 0.005, combLimit: 5.0, hsMin: 0.0747, fixedShear: true, bonded: true, anchored: true }, coef: { GvarB: 0.15 } });
  near(B2.R.strain.ga_st, 1.4 * 0.892222 / (0.1275 * r.S), 0.001, 'γ_a,st with G_min = 0.85 G'); near(B2.R.strain.ga_st, 1.71, 0.005, 'γ_a,st 1.71');
  ok(`[B] default G tolerance ±15 %: γ_a,st ${B2.R.strain.ga_st.toFixed(3)} (example 1.45 at the nominal G)`);
  assert.deepEqual(errs, [], 'console errors');
  console.log(`edm-published: ${n} checks OK (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
} finally { await b.close(); }
