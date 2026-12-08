// Steel Bridge app, F_yr of lateral-torsional buckling (SBLTB, engineer decision 2026-12-08; pending/steel-bridge.md SBPUB-1;
// fixlog/steel-bridge.md SBLTB). AASHTO LRFD 10th Ed.:
//   1. 6.10.8 (engine/flexure.js ltbFnc; every caller: Flexure, Constructibility deck placement and overhang, the rolled W diaphragm):
//      LTB uses F_yr = 0.5F_yc (Art. 6.10.8.2.3a, Eqs. 6.10.8.2.3a-2 and -5), in the inelastic equation and in L_r = πr_t√(E/F_yr);
//      FLB keeps F_yr = max(min(0.7F_yc, F_yw), 0.5F_yc) (Art. 6.10.8.2.2). Before: the FLB value in LTB as well.
//   2. App. A6 LTB (Art. A6.3.3.1, Eqs. A6.3.3.1-2 and -5): F_yr = 0.5F_yc for a welded (built-up) section, 0.7F_yc for a rolled shape, in
//      M_nc,LTB and L_r; A6 FLB keeps F_yr = min(0.7F_yc, R_hF_ytS_xt/S_xc, F_yw) ≥ 0.5F_yc (Art. A6.3.2). Before: the FLB value in LTB.
//   3. App. A6 FLB (Art. A6.3.2): k_c = 0.76 for a rolled shape, Eq. A6.3.2-6 only for a built-up section (a location is rolled when it is on
//      a rolled-shape segment, prj.rolled = SBDRolled.webs). Before: Eq. A6.3.2-6 for every section.
// Check cases (hand arithmetic in the comments; E = 29,000 ksi; before values in brackets):
//   (a) 6.10.8, FHWA-NHI-15-058 pier section (inputs as tests/engine/sb-published.test.mjs): L_b = 20 ft = 240 in, C_b = 1.0
//   (b) App. A6, the same welded pier section, C_b = 1.0
//   (c) App. A6, a rolled W21X48 in negative flexure on a rolled-shape segment; and the same plates as a built-up section
//   and what does not change: FLB, the elastic F_cr (L_b > L_r), L_b ≤ L_p.
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const E = f => path.join(ROOT, 'apps/steel-bridge', f);
const FILES = ['units.js', 'steps.js', 'vehicles.js', 'moving-load.js', 'lldf.js', 'report.js', 'aisc-w.js'].concat(['engine/rolled.js', 'engine/model.js', 'engine/sections.js', 'engine/proportions.js', 'engine/flexure.js', 'engine/owners.js',
  'engine/lldf.js', 'engine/loads.js', 'engine/shear.js', 'engine/stiffeners.js', 'engine/analysis.js', 'engine/fatigue.js', 'engine/studs.js', 'engine/framing.js', 'engine/crossframes.js',
  'engine/constructibility.js'].map(E));
const W = loadShared(...FILES);
const FX = W.SBDFlexure, C = W.SBDConstr, CF = W.SBDCrossframes, RL = W.SBDRolled, AW = W.SharedAiscW;
const ES = 29000;
const near = (a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b} (tol ${tol})`);
const J_ = o => JSON.parse(JSON.stringify(o));
// 6.10.8.2.3a: F_nc,LTB (R_b = 1) with a given F_yr; L_r = πr_t√(E/F_yr)
const ltb6108 = (Fyr, Cb, rt, Lp, Lb, cap) => { const Lr = Math.PI * rt * Math.sqrt(ES / Fyr), Fcr = Cb * Math.PI ** 2 * ES / (Lb / rt) ** 2;
  return { Lr, Fcr, LTB: Lb <= Lp ? cap : Lb <= Lr ? Math.min(Cb * (1 - (1 - Fyr / cap) * (Lb - Lp) / (Lr - Lp)) * cap, cap) : Math.min(Fcr, cap) }; };
// A6.3.3.1: L_r (Eq. A6.3.3.1-5) and M_nc,LTB (Eqs. A6.3.3.1-1, -2, -3) with a given F_yr; S_xc in³, h, r_t, L in in; RM = R_pcM_yc kip-ft
const lrA6 = (Fyr, rt, J, Sxc, h) => 1.95 * rt * ES / Fyr * Math.sqrt(J / (Sxc * h)) * Math.sqrt(1 + Math.sqrt(1 + 6.76 * (Fyr / ES * Sxc * h / J) ** 2));
const mncA6 = (Fyr, Cb, a, Lb) => { const Lr = lrA6(Fyr, a.rt, a.J, a.Sxc, a.h);
  return { Lr, MncL: Lb <= a.Lp ? a.RM : Lb <= Lr ? Math.min(Cb * (1 - (1 - Fyr * a.Sxc / 12 / a.RM) * (Lb - a.Lp) / (Lr - a.Lp)) * a.RM, a.RM) : Math.min(a.FcrA * a.Sxc / 12, a.RM) }; };
// A6.3.2: M_nc,FLB with k_c (Eqs. A6.3.2-1, -2, -4)
const mncF = (kc, a) => { const lrf = 0.95 * Math.sqrt(ES * kc / a.FyrA); return { lrf, MncF: a.lf <= a.lpf ? a.RM : (1 - (1 - a.FyrA * a.Sxc / 12 / a.RM) * (a.lf - a.lpf) / (lrf - a.lpf)) * a.RM }; };

const mat = { Fyt: 50, Fyb: 50, Fyw: 50, Fyr: 60, fc: 4 };
const NEG = { D: 54, tw: 0.5, topB: 14, topT: 2.5, botB: 14, botT: 2.75 };
const pier = (Cb, Lb = 20) => FX.location({ name: 'Pier', region: 'neg', plates: NEG, beff: 117, M: { DC1: -3197, DC2: -436, DW: -528, LLp: 0, LLn: -2450 }, Lb, Cb },
  { mat, deck: { ts: 8, tdeck: 8, haunch: 1.0, rebar: { top: { A: 14.508, c: 4.5 } } }, n: 8 });
const step = (r, id) => r.steps.find(s => s.id === id);

test('(a) 6.10.8 LTB, FHWA-NHI-15-058 pier section, L_b = 20 ft, C_b = 1.0: F_nc 41.40 -> 38.61 ksi, L_r 343.6 -> 406.5 in', () => {
  // D_c = 30.3875 in (steel + deck bars), b_fc = 14, t_fc = 2.75 in, t_w = 0.5 in, F_yc = F_yw = 50 ksi, R_h = R_b = 1.0
  // r_t = 14/√(12(1 + 30.3875(0.5)/(3(14)(2.75)))) = 14/√(12(1.131547)) = 14/3.684878 = 3.799278 in (Eq. 6.10.8.2.3a-9)
  // L_p = 1.1(3.799278)√(29,000/50) = 1.1(3.799278)(24.08319) = 100.6486 in (Eq. 6.10.8.2.3a-4); L_b = 240 in > L_p
  // F_yr (FLB, Art. 6.10.8.2.2) = max(min(0.7(50), 50), 0.5(50)) = 35 ksi [unchanged]
  // F_yr (LTB, Art. 6.10.8.2.3a) = 0.5F_yc = 25 ksi [35 ksi]
  // L_r = π(3.799278)√(29,000/25) = π(3.799278)(34.05877) = 406.5181 in [π(3.799278)√(29,000/35) = π(3.799278)(28.78492) = 343.5705 in] (Eq. 6.10.8.2.3a-5)
  // L_p < L_b ≤ L_r (both): F_nc = C_b[1 − (1 − F_yr/(R_hF_yc))(L_b − L_p)/(L_r − L_p)]R_bR_hF_yc (Eq. 6.10.8.2.3a-2)
  //   = 1.0[1 − (1 − 25/50)(139.3514/305.8695)](50) = [1 − 0.5(0.455591)](50) = 38.6102 ksi
  //   [1.0[1 − (1 − 35/50)(139.3514/242.9219)](50) = [1 − 0.3(0.573648)](50) = 41.3953 ksi]
  // f_bu = 48.666 ksi: GS7 = 48.666/38.610 = 1.2605 [1.1757] (not the method in use here: App. A6 governs, case (b))
  // C_b = 1.294: 1.294(38.6102) = 49.9616 ≤ 50 ksi [1.294(41.3953) = 53.566 -> 50.00 ksi]; GS7 0.9741 [0.9733]
  const r = pier(1), lt = r.lt;
  near(lt.rt, 3.799278, 1e-6, 'r_t'); near(lt.Lp, 100.6486, 1e-4, 'L_p'); assert.equal(lt.Fyr, 35); assert.equal(lt.FyrL, 25);
  near(lt.Lr, 406.5181, 1e-4, 'L_r'); near(lt.LTB, 38.6102, 1e-4, 'F_nc,LTB'); assert.equal(lt.Fnc, lt.LTB); assert.equal(lt.FLB, 50);
  const b = ltb6108(35, 1, lt.rt, lt.Lp, 240, 50); near(b.Lr, 343.5705, 1e-4, 'L_r before'); near(b.LTB, 41.3953, 1e-4, 'F_nc,LTB before');
  near(r.fbuC, 48.666, 1e-3, 'f_bu'); const g7 = r.checks.find(c => c.id === 'GS7'); near(g7.ratio, 1.2605, 1e-4, 'GS7'); near(r.fbuC / b.LTB, 1.1757, 1e-4, 'GS7 before');
  const r2 = pier(1.294); near(r2.lt.LTB, 49.9616, 1e-4, 'F_nc,LTB at C_b 1.294'); near(ltb6108(35, 1.294, lt.rt, lt.Lp, 240, 50).LTB, 50, 0, 'before at C_b 1.294');
  // the worked steps: both F_yr, each with its article; L_r and the inelastic LTB with 25
  assert.match(step(r, 'fx.Fyr').ref, /Art\. 6\.10\.8\.2\.2$/); assert.equal(step(r, 'fx.Fyr').value, 35); assert.match(step(r, 'fx.Fyr').label, /flange local buckling/);
  const sL = step(r, 'fx.FyrL'); assert.equal(sL.value, 25); assert.equal(sL.eq, '0.5F_{yc}'); assert.match(sL.ref, /Art\. 6\.10\.8\.2\.3a, Eqs\. 6\.10\.8\.2\.3a-2, -5/); assert.equal(sL.note, FX.FYR_NOTE.ltb);
  assert.match(step(r, 'fx.Lr').sub, /\{25\.00\}/); assert.match(step(r, 'fx.LTB').sub, /\\frac\{25\.00\}\{1\.000\(50\.00\)\}/);
  assert.ok(r.steps.findIndex(s => s.id === 'fx.FyrL') < r.steps.findIndex(s => s.id === 'fx.Lr'), 'F_yr (LTB) is worked before L_r');
});

test('(b) App. A6 LTB, the welded pier section, C_b = 1.0: F_yr = 0.5F_yc in L_r and M_nc,LTB; A6 FLB unchanged', () => {
  // App. A6 is permitted and used (web noncompact, 2D_c/t_w = 121.55 < λ_rw); R_pc = 1.044740, M_yc = 9892.336 kip-ft: R_pcM_yc = 10,334.92 kip-ft
  // S_xc = 2374.161 in³, h = 56.625 in (between the flange centroids), J = 152.0054 in⁴ (Eq. A6.3.3.1-9), r_t = 3.799278, L_p = 100.6486 in
  // F_yr (A6 FLB, Art. A6.3.2) = max(min(0.7(50), R_hF_ytS_xt/S_xc = 50(2672.401)/2374.161 = 56.28, 50), 25) = 35 ksi [unchanged]; welded: k_c by Eq. A6.3.2-6
  //   = 4/√(54/0.5) = 0.384900; λ_f = 14/(2(2.75)) = 2.545 ≤ λ_pf = 9.152: M_nc,FLB = R_pcM_yc = 10,334.92 kip-ft [unchanged]
  // F_yr (A6 LTB, welded, Art. A6.3.3.1) = 0.5F_yc = 25 ksi [35 ksi]
  // L_r = 1.95r_t(E/F_yr)√(J/(S_xch))√(1 + √(1 + 6.76(F_yrS_xch/(EJ))²)) (Eq. A6.3.3.1-5):
  //   J/(S_xch) = 152.0054/(2374.161(56.625)) = 152.0054/134,437.8 = 0.00113068, √ = 0.0336256
  //   F_yrS_xch/(EJ) = 25(134,437.8)/(29,000(152.0054)) = 0.762438; 6.76(0.762438)² = 3.929672; √(1 + √4.929672) = √3.220286 = 1.794515
  //   L_r = 1.95(3.799278)(1160)(0.0336256)(1.794515) = 518.573 in
  //   [F_yr = 35: 1.067413; 6.76(1.067413)² = 7.702187; √(1 + √8.702187) = √3.949947 = 1.987448; 1.95(3.799278)(828.5714)(0.0336256)(1.987448) = 410.233 in]
  // L_p < L_b = 240 ≤ L_r: M_nc,LTB = C_b[1 − (1 − F_yrS_xc/(R_pcM_yc))(L_b − L_p)/(L_r − L_p)]R_pcM_yc (Eq. A6.3.3.1-2)
  //   F_yrS_xc/12 = 25(2374.161)/12 = 4946.17 kip-ft; /10,334.92 = 0.478588; (139.3514/417.9244) = 0.333437
  //   = [1 − 0.521412(0.333437)](10,334.92) = 0.826142(10,334.92) = 8538.11 kip-ft
  //   [35(2374.161)/12 = 6924.64; /10,334.92 = 0.670023; 139.3514/309.5840 = 0.450126; [1 − 0.329977(0.450126)](10,334.92) = 8799.87 kip-ft]
  // M_nc = min(10,334.92, 8538.11) = 8538.11; M_u = 9620.75 kip-ft: GS9 (a6c) = 1.1268 [1.0933]
  // C_b = 1.294: 1.294(8538.11) = 11,048 > R_pcM_yc: M_nc = 10,334.92 [the same]: GS9 0.9309, unchanged
  const r = pier(1), a = r.A6;
  assert.ok(r.useA6 && a.ok); assert.equal(a.rolled, false); assert.equal(a.shape, null);
  near(a.Sxc, 2374.161, 1e-3, 'S_xc'); near(a.h, 56.625, 1e-9, 'h'); near(a.J, 152.0054, 1e-4, 'J'); near(a.RM, 10334.92, 0.01, 'R_pcM_yc');
  assert.equal(a.FyrA, 35); near(a.kc, 4 / Math.sqrt(108), 1e-12, 'k_c (Eq. A6.3.2-6)'); near(a.MncF, a.RM, 0, 'M_nc,FLB');
  assert.equal(a.FyrL, 25); near(a.Lr, 518.573, 1e-3, 'L_r'); near(a.MncL, 8538.11, 0.01, 'M_nc,LTB'); near(a.Lr, lrA6(25, a.rt, a.J, a.Sxc, a.h), 1e-9, 'L_r formula');
  const b = mncA6(35, 1, a, 240); near(b.Lr, 410.233, 1e-3, 'L_r before'); near(b.MncL, 8799.87, 0.01, 'M_nc,LTB before');
  const g9 = r.checks.find(c => c.key === 'a6c'); assert.equal(g9.inUse, true); near(g9.ratio, 1.1268, 1e-4, 'GS9'); near(g9.demand / b.MncL, 1.0933, 1e-4, 'GS9 before');
  const r2 = pier(1.294); assert.equal(r2.A6.MncL, r2.A6.RM); near(r2.checks.find(c => c.key === 'a6c').ratio, 0.9309, 1e-4, 'GS9 at C_b 1.294 (unchanged)');
  // the worked steps
  const kc = step(r, 'fx.a6.kc'), fyr = step(r, 'fx.a6.Fyr'), fyl = step(r, 'fx.a6.FyrL'), lr = step(r, 'fx.a6.Lr'), ml = step(r, 'fx.a6.MncL');
  assert.ok(kc && fyr && fyl && lr && ml && step(r, 'fx.a6.MncF'), 'the A6 FLB and LTB steps');
  near(kc.value, a.kc, 0, 'k_c step'); assert.match(kc.ref, /Eq\. A6\.3\.2-6/); assert.equal(fyr.value, 35); assert.match(fyr.ref, /Art\. A6\.3\.2/);
  assert.equal(fyl.value, 25); assert.match(fyl.eq, /0\.5F_\{yc\}/); assert.match(fyl.ref, /Art\. A6\.3\.3\.1/); assert.match(lr.sub, /25\.00/); near(ml.value, a.MncL, 1e-9, 'M_nc,LTB step');
  assert.match(ml.ref, /Eq\. A6\.3\.3\.1-2/);
});

test('(c) App. A6, rolled W21X48 on a rolled-shape segment: k_c = 0.76, F_yr (LTB) = 0.7F_yc; the same plates built-up: Eq. A6.3.2-6, 0.5F_yc', () => {
  // W21X48 equivalent plates (engine/rolled.js): D = 20.6 − 2(0.43) = 19.74, t_w = 0.35, flanges 8.14 × 0.43 in; Grade 50, negative flexure at
  // x = 30 ft (rolled segment 0 to 60 ft), deck 8 in, haunch 2 in, b_eff 96 in, deck bars 10 in² at 4 in, n = 8; L_b = 12 ft = 144 in, C_b = 1.0;
  // M: DC1 −100, DC2 −15, DW −20, LL+IM −150 kip-ft: M_u = 1.25(115) + 1.5(20) + 1.75(150) = 436.25 kip-ft.
  // App. A6 permitted. D_c = 16.6874 in; R_pc = 1.132160, M_yc = 529.8248 kip-ft: R_pcM_yc = 599.846 kip-ft; S_xc = 127.1580 in³, h = 20.17 in,
  // J = 0.699217 in⁴, r_t = 1.883645 in, L_p = 1.1(1.883645)(24.08319) = 49.9006 in. F_yr (A6 FLB) = min(35, 50(507.5435)/127.158 = 199.6, 50) = 35 ksi.
  // FLB: λ_f = 8.14/(2(0.43)) = 9.46512 > λ_pf = 0.38√580 = 9.15161
  //   rolled: k_c = 0.76 [Eq. A6.3.2-6: 4/√(19.74/0.35) = 4/√56.4 = 0.532624]
  //   λ_rf = 0.95√(29,000(0.76)/35) = 0.95√629.714 = 23.8394 [0.95√(29,000(0.532624)/35) = 0.95√441.317 = 19.9572]
  //   M_nc,FLB = [1 − (1 − 35(127.158)/12/599.846)(9.46512 − 9.15161)/(λ_rf − 9.15161)](599.846): 35(127.158)/12 = 370.878; /599.846 = 0.618288
  //     = [1 − 0.381712(0.31351/14.6878)](599.846) = [1 − 0.381712(0.021345)](599.846) = 594.959 kip-ft [0.31351/10.8056 = 0.029014: 593.203]
  //   F_yr (A6 LTB) rolled = 0.7F_yc = 35 ksi [FyrA = 35: the same here]:
  //   L_r = 1.95(1.883645)(29,000/35)√(0.699217/(127.158(20.17)))√(1 + √(1 + 6.76(35(127.158)(20.17)/(29,000(0.699217)))²)) = 178.044 in [178.044]
  //   M_nc,LTB = [1 − (1 − 0.618288)(144 − 49.9006)/(178.044 − 49.9006)](599.846) = [1 − 0.381712(0.734326)](599.846) = 431.708 kip-ft [431.708]
  //   M_nc = 431.708: GS9 = 436.25/431.708 = 1.0105 [1.0105]
  // The same plates as a built-up (welded) section (no rolled segment): k_c = 0.532624, M_nc,FLB = 593.203 [unchanged]; F_yr (LTB) = 25 ksi [35]:
  //   L_r = 214.337 in [178.044]; M_nc,LTB = [1 − (1 − 25(127.158)/12/599.846)(94.0994/164.4364)](599.846) = [1 − 0.558369(0.572255)](599.846)
  //   = 408.179 kip-ft [431.708]; GS9 = 436.25/408.179 = 1.0688 [1.0105]
  // 6.10.8 (GS7, not the method in use) at either: F_yr (LTB) = 0.5F_yc whatever the section (Art. 6.10.8.2.3a): L_r = π(1.883645)(34.05877) = 201.548 in
  //   [170.339]; F_nc,LTB = [1 − 0.5(94.0994/151.6474)](50) = 34.487 ksi [[1 − 0.3(94.0994/120.4383)](50) = 38.280]
  const sh = AW.get('W21X48'), pl = RL.plates(sh);
  assert.deepEqual(J_(pl), { D: 19.74, tw: 0.35, topB: 8.14, topT: 0.43, botB: 8.14, botT: 0.43 });
  const at = rolled => FX.location({ name: 'R', x: 30, region: 'neg', plates: pl, beff: 96, M: { DC1: -100, DC2: -15, DW: -20, LLp: 0, LLn: -150 }, Lb: 12, Cb: 1 },
    { mat, deck: { ts: 8, tdeck: 8, haunch: 2, rebar: { top: { A: 10, c: 4 } } }, n: 8, rolled: rolled ? [{ x0: 0, x1: 60, name: 'W21X48', tw: sh.tw }] : [] });
  const R = at(true), a = R.A6, B = at(false), b = B.A6;
  assert.ok(R.useA6 && B.useA6);
  assert.equal(a.rolled, true); assert.equal(a.shape, 'W21X48'); assert.equal(b.rolled, false);
  near(a.RM, 599.846, 1e-3, 'R_pcM_yc'); near(a.rt, 1.883645, 1e-6, 'r_t'); near(a.Lp, 49.9006, 1e-4, 'L_p'); assert.equal(a.FyrA, 35);
  // FLB
  assert.equal(a.kc, 0.76); near(b.kc, 4 / Math.sqrt(19.74 / 0.35), 1e-12, 'k_c built-up'); near(b.kc, 0.532624, 1e-6, 'k_c built-up');
  near(a.lrf, 23.8394, 1e-4, 'λ_rf rolled'); near(b.lrf, 19.9572, 1e-4, 'λ_rf built-up');
  near(a.MncF, 594.959, 1e-3, 'M_nc,FLB rolled'); near(a.MncF, mncF(0.76, a).MncF, 1e-9, 'M_nc,FLB formula'); near(b.MncF, 593.203, 1e-3, 'M_nc,FLB built-up (as before, the rolled one too)');
  near(mncF(b.kc, a).MncF, 593.203, 1e-3, 'rolled M_nc,FLB before (Eq. A6.3.2-6)');
  // LTB
  assert.equal(a.FyrL, 35); assert.equal(b.FyrL, 25);
  near(a.Lr, 178.044, 1e-3, 'L_r rolled'); near(a.MncL, 431.708, 1e-3, 'M_nc,LTB rolled'); near(mncA6(35, 1, a, 144).MncL, a.MncL, 1e-9, 'rolled = before (0.7F_yc = FyrA here)');
  near(b.Lr, 214.337, 1e-3, 'L_r built-up'); near(b.MncL, 408.179, 1e-3, 'M_nc,LTB built-up'); near(mncA6(35, 1, b, 144).MncL, 431.708, 1e-3, 'built-up before');
  near(R.checks.find(c => c.key === 'a6c').ratio, 1.0105, 1e-4, 'GS9 rolled'); near(B.checks.find(c => c.key === 'a6c').ratio, 1.0688, 1e-4, 'GS9 built-up');
  // 6.10.8 at either: 0.5F_yc
  for (const q of [R, B]) { assert.equal(q.lt.FyrL, 25); near(q.lt.Lr, 201.548, 1e-3, 'L_r 6.10.8'); near(q.lt.LTB, 34.487, 1e-3, 'F_nc,LTB 6.10.8'); }
  near(ltb6108(35, 1, R.lt.rt, R.lt.Lp, 144, 50).LTB, 38.280, 1e-3, '6.10.8 before');
  // the worked steps say rolled / built-up
  const kc = step(R, 'fx.a6.kc'), fy = step(R, 'fx.a6.FyrL'); assert.equal(kc.value, 0.76); assert.match(kc.eq, /rolled/); assert.equal(fy.value, 35); assert.match(fy.eq, /0\.7F_\{yc\}/);
  const kcB = step(B, 'fx.a6.kc'), fyB = step(B, 'fx.a6.FyrL'); assert.match(kcB.ref, /Eq\. A6\.3\.2-6/); assert.equal(fyB.value, 25); assert.match(fyB.eq, /0\.5F_\{yc\}/);
  // SBLTB2 (engineer 2026-12-08): a rolled segment covers x0 ≤ x ≤ x1; at a joint with a built-up (plate) segment the built-up values govern
  const atX = (x, rolled, plateSegs) => FX.location({ name: 'R', x, region: 'neg', plates: pl, beff: 96, M: { DC1: -100, DC2: -15, DW: -20, LLp: 0, LLn: -150 }, Lb: 12, Cb: 1 },
    { mat, deck: { ts: 8, tdeck: 8, haunch: 2, rebar: { top: { A: 10, c: 4 } } }, n: 8, rolled, plateSegs }).A6;
  const W1 = { x0: 0, x1: 60, name: 'W21X48', tw: sh.tw }, W2 = { x0: 60, x1: 120, name: 'W21X48', tw: sh.tw };
  const J60 = atX(60, [W1], [{ x0: 60, x1: 120 }]); assert.equal(J60.rolled, false, 'rolled / plate joint: built-up'); assert.equal(J60.FyrL, 25); near(J60.kc, b.kc, 1e-12, 'k_c built-up at the joint');
  assert.equal(atX(0, [W1], [{ x0: 60, x1: 120 }]).rolled, true, 'girder end of a rolled segment: rolled');
  assert.equal(atX(60, [W1, W2], []).rolled, true, 'rolled / rolled joint: rolled');
  assert.equal(atX(61, [W1], [{ x0: 60, x1: 120 }]).rolled, false, 'on the plate segment: built-up');
  assert.equal(atX(60, [W1]).rolled, true, 'no plate segment given: the rolled end is rolled');
});

test('unchanged: FLB, the elastic F_cr (L_b > L_r), and L_b ≤ L_p', () => {
  // FLB F_yr is 35 ksi in both (the pier section: λ_f = 2.545 ≤ λ_pf, F_nc,FLB = 50): asserted in (a), (b), (c).
  // L_b = 40 ft = 480 in > L_r = 406.52 (and > 343.57 before): F_nc = F_cr = π²(29,000)/(480/3.799278)² = 286,220.5/15,962.0 = 17.931 ksi, both
  const r = pier(1, 40); assert.ok(r.Lb * 12 > r.lt.Lr); near(r.lt.LTB, r.lt.Fcr, 0, 'elastic'); near(r.lt.Fcr, 17.931, 1e-3, 'F_cr');
  near(ltb6108(35, 1, r.lt.rt, r.lt.Lp, 480, 50).LTB, r.lt.LTB, 1e-12, 'the same as before');
  // A6: L_b = 480 ≤ L_r = 518.57 now (inelastic), > 410.23 before (elastic): the region moves; at L_b = 50 ft = 600 in both are elastic, M_nc = F_crS_xc
  const e = pier(1, 50); assert.ok(600 > e.A6.Lr); near(e.A6.MncL, mncA6(35, 1, e.A6, 600).MncL, 1e-9, 'A6 elastic: as before');
  near(e.A6.MncL, Math.min(e.A6.FcrA * e.A6.Sxc / 12, e.A6.RM), 1e-9, 'A6 elastic');
  // L_b = 8 ft = 96 in ≤ L_p = 100.65: F_nc = R_bR_hF_yc = 50 ksi and M_nc,LTB = R_pcM_yc, both
  const c = pier(1, 8); assert.equal(c.lt.LTB, 50); assert.equal(c.A6.MncL, c.A6.RM); assert.equal(c.lt.Fnc, 50);
});

test('every caller of ltbFnc: deck placement, the overhang (OH2) and the rolled W diaphragm take F_yr = 0.5F_yc in LTB', () => {
  // deck placement: the hand check of constructibility.test.mjs (flanges 16 × 1, web 60 × 1/2, L_b,C = 20 ft): L_r = 431.3786 in, F_nc,LTB = 39.74071 ksi
  const r = C.location({ name: 'hand', plates: { D: 60, tw: 0.5, topB: 16, topT: 1, botB: 16, botT: 1 }, M: { DC1: 1000, DCc: 1100, CL: 100 }, V: { DC1: 50, CL: 5 }, LbC: 20, CbC: 1, do: 0, end: false },
    { mat: { Fyt: 50, Fyb: 50, Fyw: 50 }, G: C.factors() });
  assert.equal(r.ltC.Fyr, 35); assert.equal(r.ltC.FyrL, 25); near(r.ltC.Lr, 431.3786, 1e-4, 'L_r'); near(r.ltC.LTB, 39.74071, 1e-5, 'LTB');
  const s = r.steps.find(q => /\.FyrL$/.test(q.id)); assert.ok(s, 'the F_yr (LTB) step'); assert.equal(s.value, 25); assert.match(s.ref, /Art\. 6\.10\.8\.2\.3a/);
  assert.ok(C.notes().some(t => /0\.5F_yc/.test(t) && /6\.10\.8\.2\.3a/.test(t)), 'the Constructibility notes state the F_yr basis');
  // overhang OH2 (exterior girder, the same section, L_b = 25 ft = 300 in): r_t = 4.031621, L_p = 106.8037 in;
  //   L_r = π(4.031621)√(29,000/25) = 431.3786 in [364.5814]; F_nc,LTB = [1 − 0.5(193.1963/324.5749)](50) = [1 − 0.5(0.595229)](50) = 35.1193 ksi
  //   [[1 − 0.3(193.1963/257.7777)](50) = [1 − 0.3(0.749468)](50) = 38.7580 ksi]
  const O = C.overhang([{ name: 'x', x: 10, D: 60, tw: 0.5, topB: 16, topT: 1, botB: 16, botT: 1, Lb: 25, MDC1: 500, MCL: 50 }], { ...C.OH_DEF }, { Fyf: 50, Fyw: 50 }), o = O.rows[0];
  assert.equal(o.Fyr, 35); assert.equal(o.FyrL, 25); near(o.Lr, 431.3786, 1e-4, 'OH L_r');
  assert.equal(O.Cb, 1); assert.equal(o.Rh, 1); near(o.FncL, 35.1193, 1e-4, 'OH F_nc,LTB'); near(o.checks.find(c => c.id === 'OH2').capacity, o.FncL, 0, 'OH2 capacity = F_nc,LTB (FLB 50)');
  near(o.FncL, ltb6108(25, O.Cb, o.rt, o.Lp, o.LbIn, o.Rh * 50).LTB, 1e-9, 'OH F_nc,LTB formula');
  // the rolled W24x55 diaphragm (6.10.8, L_b = girder spacing, C_b = 1.0)
  const p = J_(CF.DEF); p.dia.on = 'yes'; p.dia.shape = 'W24x55'; const R = CF.compute(p, null); CF.checks(R); const D = R.DIA.i;
  assert.equal(D.lt.FyrL, 0.5 * D.Fy); near(D.lt.Lr, Math.PI * D.lt.rt * Math.sqrt(ES / (0.5 * D.Fy)), 1e-9, 'diaphragm L_r');
  const m = R.steps.find(q => q.id === 'cf.cfd.Mn'); assert.match(m.note, /lateral-torsional buckling F_yr = 0\.5F_y = 25\.00 ksi \(Art\. 6\.10\.8\.2\.3a/);
});

test('the F_yr basis notes (Flexure tab and Report text) cite the 10th Ed. articles, with no "pending engineer review"', () => {
  const N = FX.FYR_NOTE; assert.ok(N && N.basis && N.flb && N.ltb && N.a6);
  for (const t of Object.values(N)) assert.doesNotMatch(t, /pending/i);
  assert.match(N.basis, /10th Ed\./); assert.match(N.basis, /6\.10\.8\.2\.2/); assert.match(N.basis, /6\.10\.8\.2\.3a/); assert.match(N.basis, /A6\.3\.2/); assert.match(N.basis, /A6\.3\.3\.1/);
  assert.match(N.basis, /0\.7F_yc rolled/); assert.match(N.basis, /k_c = 0\.76/);
});
