// lldf.html (engine shared/lldf.js, window.SharedLLDF) against published worked examples (LLVER, 2026-12-08).
// Sources (local PDFs; numbers and citations only, nothing copied; the comparison is in fixlog/lldf.md LLVER):
//   [PS]  FHWA, "LRFD Design Example for Prestressed Concrete Girder Superstructure Bridge" (Task Order DTFH61-02-T-63032,
//         AASHTO LRFD 2nd Ed. 1998 with interims to 2002), Design Step 5.1 "Live load distribution factors", pp. 5-1 to 5-9.
//         The same step, with the same numbers, is repeated in FHWA-NHI-15-058 (2015, 7th Ed. 2014), prestressed example, Step 5.1.
//   [S2A] FHWA Steel Bridge Design Handbook, Design Example 2A, Two-Span Continuous Straight Composite Steel I-Girder Bridge,
//         FHWA-IF-12-052 Vol. 21 (Nov. 2012, AASHTO LRFD 5th Ed. 2010), Section 5.2, pp. 15-25.
//   [NHI] FHWA, "LRFD for Highway Bridge Superstructures, Design Examples", FHWA-NHI-15-058 (Aug. 2015, AASHTO LRFD 7th Ed. 2014
//         with 2015 interims), steel girder example, Design Step 3.5, pp. 3-24 to 3-30.
// The app follows AASHTO LRFD 10th Ed. (2024). The beam-slab equations used here (Tables 4.6.2.2.2b-1, 4.6.2.2.2d-1, 4.6.2.2.3a-1,
// 4.6.2.2.3b-1, 4.6.2.2.3c-1, Eq. 4.6.2.2.1-1, Eq. C4.6.2.2.2d-1, Table 3.6.1.1.2-1) are the same in the 2nd, 5th, 7th and 10th Eds.,
// so every published factor is matched to the example's 3-decimal rounding (0.0006; 0.0015 where the example multiplied an
// already-rounded intermediate, CH below). The differences, all explained (none is a [CALC] item):
//   D1 [PS] the rigid cross-section check: the app takes N_L = INT(52/12) = 4 lanes on the 52-ft roadway (Art. 3.6.1.1.1); the example
//      uses the 3 striped lanes. The 4-lane case (0.549) does not govern, so the governing rigid value (2 lanes, 0.776/0.777) is the same.
//   D2 [PS] exterior shear, 2+ lanes: the app takes max(e x g_int, rigid) x skew correction = max(0.762, 0.777) x 1.0466 = 0.813; the
//      example lists the rigid check (0.776) without the shear skew factor. Neither governs (the one-lane lever rule 0.845 does).
//   D3 [S2A] exterior shear e-factor: the example writes e = 0.60 + d_e/9.1 = 0.820; Table 4.6.2.2.3b-1 (5th Ed. as 10th) gives
//      e = 0.60 + d_e/10 = 0.800, as the app. A slip in the example; it does not govern (the rigid check 0.860 does).
//   D4 [PS] moment e-factor: the example rounds e = 0.97 (0.772); the app keeps e = 0.97147 (0.7731). Rounding only.
import assert from 'node:assert/strict';
import { loadShared, test } from './harness.mjs';

const SL = loadShared('lldf.js').SharedLLDF;
// published values are rounded to 3 decimals: |app - published| <= 0.0005 (+ a hair for the example's own rounded inputs)
const pub = (a, b, w, tol = 0.0006) => assert.ok(Math.abs(a - b) <= tol, `${w}: app ${a} vs published ${b} (tol ${tol})`);
// CH: a published value the example computed from an already-rounded intermediate (e.g. 0.672 x 1.2 = 0.806, where the unrounded
// 0.67241 x 1.2 = 0.80690): the rounding of the intermediate (<= 0.0005) times the factor, plus the final rounding.
const CH = 0.0015;
const near = (a, b, w, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol, `${w}: ${a} vs ${b}`);
const base = { truckGaps: [4, 4, 4, 4], depth: 0, boxB: 0, boxI: 0, boxJ: 0, skewV: null };

// [PS] AASHTO Type VI (28/72) girders, 6 lines at 9'-8", two 110-ft spans (simple spans made continuous), skew 20°,
// overhang 3'-6 1/4" from the fascia girder CL, Type F parapet 1'-8 1/4" at the base (d_e = 1.833 ft), roadway 52 ft,
// t_s = 8 in (the example keeps the 1/2-in integral wearing surface), n = 4,696/3,834 = 1.225, I = 733,320 in^4, A = 1,085 in^2,
// e_g = 35.62 + 8/2 = 39.62 in (haunch ignored).
const PS = { ...base, type: 'k', L: 110, spans: [110, 110], ts: 8, skew: 20, OL: 3 + 6.25 / 12, OR: 3 + 6.25 / 12, rL: 1 + 8.25 / 12,
  rR: 1 + 8.25 / 12, Nb: 6, spacings: Array(5).fill(9 + 8 / 12), I: 733320, A: 1085, eg: 39.62, n: 1.225 };

test('[PS] FHWA PS example Step 5.1.1-5.1.9: K_g, interior moment / shear / fatigue factors, shear skew correction', () => {
  const R = SL.computeBridge(PS), int = R.members[1];
  assert.equal(R.geo.roadway.toFixed(3), '52.000'); pub(R.geo.deL, 1.83, 'd_e', 0.004);
  near(R.Kg, 2984704, 'K_g (Step 5.1.3: 2,984,704 in^4)', 1);
  pub(int.emp.mom2, 0.796, 'g_M 2+ lanes (5.1.4)'); pub(int.emp.mom1, 0.542, 'g_M 1 lane (5.1.5)');
  assert.equal(R.skew.scfM, 1, 'no moment skew reduction below 30° (5.1.5; Table 4.6.2.2.2e-1)');
  pub(R.skew.scfV, 1.047, 'shear skew correction (5.1.6)');
  pub(int.emp.shr2, 0.929, 'g_V 2+ lanes before skew (5.1.7)'); pub(int.r.shr2, 0.973, 'g_V 2+ lanes (5.1.7)');
  pub(int.emp.shr1, 0.747, 'g_V 1 lane before skew (5.1.8)'); pub(int.r.shr1, 0.782, 'g_V 1 lane (5.1.8)');
  pub(int.gM, 0.796, 'design g_M interior (5.1.9)'); pub(int.gV, 0.973, 'design g_V interior (5.1.9)');
  pub(int.fatM, 0.452, 'fatigue g_M interior (5.1.9)'); pub(int.fatV, 0.652, 'fatigue g_V interior (5.1.9; chained: 0.782 / 1.2)', CH);
});

test('[PS] FHWA PS example Step 5.1.10-5.1.16: exterior girder, lever rule, e-factors, rigid section (D1, D2, D4)', () => {
  const R = SL.computeBridge(PS), ext = R.members[0];
  pub(ext.lever1.R, 0.672, 'lever rule, one truck, no m (5.1.12)'); pub(ext.lever1.df, 0.806, 'lever rule x 1.2 (5.1.12; chained: 0.672 x 1.2)', CH);
  pub(ext.eM, 0.97, 'e moment (5.1.11; D4: app 0.97147)', 0.002); pub(ext.mE, 0.772, 'e x g_int moment (5.1.11; D4)', 0.0015);
  near(ext.mE, 0.97146520 * 0.79579941, 'app e x g_int moment (D4)', 1e-6);
  pub(ext.eV, 0.783, 'e shear (5.1.13)'); pub(ext.vE * R.skew.scfV, 0.762, 'e x g_int shear (5.1.13: e x 0.973; the app applies the skew factor after e)');
  // 5.1.15 rigid section: one lane 0.477 (x1.2 = 0.572), two 0.776, three 0.899 (x0.85 = 0.764); D1: the app adds a 4th lane
  const t = ext.rig.trials;
  pub(t[0].R, 0.477, 'rigid R 1 lane'); pub(t[0].g, 0.572, 'rigid 1 lane x m'); pub(t[1].g, 0.776, 'rigid 2 lanes', 0.0011);
  pub(t[2].R, 0.899, 'rigid R 3 lanes'); pub(t[2].g, 0.764, 'rigid 3 lanes x m');
  assert.equal(R.geo.NL, 4); near(t[3].g, 0.65 * (4 / 6 + (24 + 2 / 12) * 12 / ext.rig.sumX2), 'D1: 4th lane (app only)', 1e-6);
  near(ext.rig.g, t[1].g, 'rigid governing = 2 lanes (as the example)');
  // design values (5.1.16): moment 0.806 (lever), shear 1.047 x 0.806 = 0.845; fatigue 0.672 / 0.704
  pub(ext.gM, 0.806, 'design g_M exterior (chained, as 5.1.12)', CH); pub(ext.r.shrExt1, 0.845, 'g_V 1 lane x skew (5.1.14)');
  pub(ext.gV, 0.845, 'design g_V exterior'); near(ext.r.shrExt2, Math.max(ext.vE, ext.rig.g) * R.skew.scfV, 'D2: app shear 2+ lanes');
  pub(ext.fatM, 0.672, 'fatigue g_M exterior'); pub(ext.fatV, 0.704, 'fatigue g_V exterior (5.1.14)');
});

// [S2A] 4 plate girders at 10.0 ft, 3.5-ft overhangs, roadway 34 ft centred (railing 1.5 ft, d_e = 2.0 ft), two 90-ft spans,
// no skew, t_s = 8.0 in (8.5 in less the 1/2-in wearing surface), n = 8.
const S2A = { ...base, type: 'a', L: 90, spans: [90, 90], ts: 8, skew: 0, OL: 3.5, OR: 3.5, rL: 1.5, rR: 1.5, Nb: 4, spacings: [10, 10, 10], n: 8 };

test('[S2A] FHWA-IF-12-052 Vol. 21, 5.2.1: positive flexure, interior and exterior, fatigue (D3)', () => {
  const R = SL.computeBridge({ ...S2A, I: 15969, A: 48.88, eg: 31.26 }), int = R.members[1], ext = R.members[0];
  near(R.Kg, 509871, 'K_g (509,871 in^4)', 1); assert.equal(R.geo.NL, 2);
  pub(int.emp.mom1, 0.508, 'g_M 1 lane'); pub(int.emp.mom2, 0.734, 'g_M 2 lanes'); pub(int.gM, 0.734, 'design g_M interior');
  pub(int.emp.shr1, 0.760, 'g_V 1 lane'); pub(int.emp.shr2, 0.952, 'g_V 2 lanes'); pub(int.gV, 0.952, 'design g_V interior');
  pub(ext.lever1.df, 0.840, 'lever rule x 1.2'); pub(ext.eM, 0.990, 'e moment', 0.0003);
  pub(ext.eM * int.emp.mom1, 0.503, 'e x g_int 1 lane (shown in the example only)'); pub(ext.mE, 0.727, 'e x g_int 2 lanes');
  pub(ext.rig.trials[0].g, 0.732, 'rigid 1 lane'); pub(ext.rig.trials[1].g, 0.860, 'rigid 2 lanes');
  pub(ext.gM, 0.860, 'design g_M exterior (rigid governs)'); pub(ext.gV, 0.860, 'design g_V exterior (rigid governs)');
  // D3: Table 4.6.2.2.3b-1 e = 0.60 + d_e/10 = 0.800 (example: /9.1 = 0.820); e x g_int = 0.761 (example 0.781); not governing
  near(ext.eV, 0.8, 'D3: e shear per the table'); pub(ext.vE, 0.800 * 0.951701, 'D3: app e x g_int shear');
  assert.ok(ext.vE < ext.rig.g, 'D3 does not govern');
  pub(ext.fatM, 0.700, 'fatigue g_M (lever / 1.2)'); pub(ext.fatV, 0.700, 'fatigue g_V (lever / 1.2)');
});

test('[S2A] FHWA-IF-12-052 Vol. 21, 5.2.2: negative flexure interior moment (K_g of Section 2)', () => {
  const R = SL.computeBridge({ ...S2A, I: 19616, A: 56.75, eg: 28.64 }), int = R.members[1];
  near(R.Kg, 529321, 'K_g (529,321 in^4)', 1);
  pub(int.emp.mom1, 0.510, 'g_M 1 lane'); pub(int.emp.mom2, 0.737, 'g_M 2 lanes');
});

// [NHI] 5 plate girders at 9'-9", overhangs 3'-2 1/4", parapet 1'-5 1/4" (d_e = 1.75 ft), deck 45'-4 1/2", roadway 42.5 ft
// (3 lanes), spans 120 + 120 ft (L = 120 ft), no skew, t_s = 8.0 in, K_g = 819,068 in^4 (the example's length-weighted average of
// its Table 3-9; entered here as n = 1, I = K_g, A = 0).
const NHI = { ...base, type: 'a', L: 120, spans: [120, 120], ts: 8, skew: 0, OL: 3 + 2.25 / 12, OR: 3 + 2.25 / 12, rL: 1 + 5.25 / 12,
  rR: 1 + 5.25 / 12, Nb: 5, spacings: [9.75, 9.75, 9.75, 9.75], n: 1, I: 819068, A: 0, eg: 0 };

test('[NHI] FHWA-NHI-15-058 steel example, Step 3.5: interior, exterior, rigid section (3 lanes)', () => {
  const R = SL.computeBridge(NHI), int = R.members[1], ext = R.members[0];
  assert.equal(R.geo.NL, 3); near(ext.de, 1.75, 'd_e');
  pub(int.emp.mom1, 0.472, 'g_M 1 lane'); pub(int.emp.mom2, 0.696, 'g_M 2+ lanes');
  pub(int.emp.shr1, 0.750, 'g_V 1 lane'); pub(int.emp.shr2, 0.935, 'g_V 2+ lanes');
  pub(ext.lever1.R, 0.667, 'lever rule, no m'); pub(ext.lever1.df, 0.800, 'lever rule x 1.2');
  pub(ext.eM, 0.962, 'e moment'); pub(ext.mE, 0.670, 'e x g_int moment');
  pub(ext.eV, 0.775, 'e shear'); pub(ext.vE, 0.725, 'e x g_int shear');
  const t = ext.rig.trials;
  pub(t[0].R, 0.533, 'rigid R 1 lane'); pub(t[0].g, 0.640, 'rigid 1 lane x 1.2');
  pub(t[1].g, 0.821, 'rigid 2 lanes'); pub(t[2].R, 0.862, 'rigid R 3 lanes'); pub(t[2].g, 0.733, 'rigid 3 lanes x 0.85 (chained: 0.862 x 0.85)', CH);
  // the example stops at the trials; the app's exterior design value is the largest, 0.821 (rigid, 2 lanes), moment and shear
  pub(ext.gM, 0.821, 'design g_M exterior'); pub(ext.gV, 0.821, 'design g_V exterior');
});

// [S2A] 5.2.1.4: live-load deflection factor, all lanes loaded, girders deflect equally: m N_L / N_b = 1.0 x 2 / 4 = 0.500.
// lldf.html's deflDF(p, R) (LLDEF, page code, driven in tests/smoke/lldf-defl.mjs) is g_D = multiplePresence(N_L) x N_L / N_b with
// N_L = R.geo.NL; here its inputs from the shared engine.
test('[S2A] FHWA-IF-12-052 Vol. 21, 5.2.1.4: live-load deflection factor 0.500 (inputs of lldf.html deflDF)', () => {
  const R = SL.computeBridge({ ...S2A, I: 15969, A: 48.88, eg: 31.26 });
  assert.equal(R.geo.NL, 2); near(SL.multiplePresence(R.geo.NL) * R.geo.NL / S2A.Nb, 0.5, 'g_D');
});
