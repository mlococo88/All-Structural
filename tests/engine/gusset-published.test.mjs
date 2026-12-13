// Gusset Plate Rating.html against the published LRFR gusset plate rating example of the AASHTO Manual for Bridge Evaluation (verification
// run 2026-12-08; pending/Gusset Plate Rating.md "Verification against published worked examples"). The tool's own engine (the GPR block of
// the page, which also exports itself for Node) runs here unchanged in a vm context. Nothing is changed in the tool.
//
// Source: AASHTO, The Manual for Bridge Evaluation, 4th Edition (2026), Appendix A, Example A11 "Through truss bridge: gusset plate rating",
// Part A (LRFR), Articles A11A.1 to A11A.9, pp. A-281 to A-298 (licensed copy; only input and result numbers are used here, cited by
// article and page; no text, table or figure is copied).
//   Joint L2 of a through truss, built 1991: two gusset plates 1 1/8 in., Grade 50 (F_y 50, F_u 65 ksi); 7/8 in. A325 bolts (threads
//   excluded), standard holes subpunched and reamed; DW = 0; phi_s = 0.90, phi_c = 1.00; gamma_DC 1.25, gamma_LL 1.75 / 1.35 (Inventory /
//   Operating). Member forces (unfactored, both plates, kips): M1 (left chord) DL 908.8, LL+IM 158.3; M2 (diagonal, tension, 60 deg from
//   horizontal) 1012.8 / 236; M3 (vertical) -12 / 0; M4 (diagonal, compression) -985 / -236; M5 (right chord) 1907 / 394. Section loss is on
//   one gusset plate only; the example turns it into an equivalent thickness for each check (t_eq).
//
// How the example is entered: one project (model() below) with the example's members and forces; the example's own derived dimensions are
// entered through the tool's derived-geometry overrides (Whitmore widths, L_mid, block shear lengths, shear plane lengths), because the tool
// would otherwise derive them from its own outline and fastener grids, and the example's figure geometry is not reproduced here. The section
// loss is entered per check as a uniform loss on plate 2 equal to 1.125 - t_eq (Plates tab, "thickness loss per plate").
//
// Results (A = the example, T = the tool; kips unless noted):
//   1. M1 bolt shear (A11A.2, Eq. 6A.6.12.6.2-1, filler factor Eq. 6A.6.12.6.2-3 with gamma = 24(0.875)/(26.25)(0.75) = 1.067, R = 0.6596):
//      per bolt A 18.3, T 18.276; 182 bolts: A 3330 (18.3 rounded x 182), T 3326.2. MATCH (rounding).
//   2. M1 bearing (Eq. 6A.6.12.6.4-1): per bolt 0.80(2.4)(0.875)(1.125)(65) = 122.85: A 122.8, T 22358.7 / 182 = 122.85. MATCH.
//   3. M1 slip (Eq. 6A.6.12.6.3-1, Class B, K_s 0.50, P_t 39): 1.0(0.50)(1)(39)(182) = 3549: A 3549, T 3549.0. MATCH.
//   4. M2 Whitmore (A11A.4): yield 0.95(50)(2 x 59.08 x 1.125) = 6314: T 6314.2. MATCH. Net fracture 0.80(65)(119.43) = 6210: T 5875.5 with
//      the tool's default A_n <= 0.85 A_g (LRFD 10th Ed. 6.13.5.2; MBE Eq. 6A.6.12.6.8-3 has no such limit: known, conservative, fix log
//      #1344 open item 9), T 6210.4 with that switch off (code parameter capAnOn = 0). DIFFERENCE explained (method, conservative).
//   5. M2 block shear (Eq. 6A.6.12.6.8-1): 1.00(1.0)[0.58(65)(108.81) + 65(22.5)] = 5564.6: T 5564.6. MATCH.
//   6. M3 Whitmore buckling (A11A.5, Eqs. 6A.6.12.6.7a-1, -2, -4; L_mid 5.93, W 76.35, t_eq 0.8847 / 1.125): A 7231.9, T 7232.3. MATCH.
//      (The example prints t_eq = 0.88 but computes with the unrounded 0.8847: P_o1 = 3377.4.)
//   7. M4 Whitmore buckling (A11A.6; L_mid 31.50, W 55.64, t_eq 0.8632 / 1.125): A 4207.1, T 4207.0. MATCH.
//   8. M4 partial shear plane (Eq. 6A.6.12.6.6-1, length 63.80, plane 30 deg from the member, t_eq 0.9911 / 1.125): A 3978.5 as the member
//      force (capacity / cos 30); T 3445.5 as the force along the plane (the tool rates the member force component along the plane,
//      F cos 30), and 3445.5 / cos 30 = 3978.5. MATCH (same rating factor, different bookkeeping).
//   9. Horizontal shear plane (A11A.7, length 99.65, 52 holes on both plates): yield with t_eq 0.95 (the example rounds here) A 5277, T 5276.9;
//      fracture 0.80(0.58)(65)(2 x 99.65 - 52)(1.125) = 4998 (no loss: the example says the loss does not reach the net section): T 4997.9.
//      MATCH.
//  10. Chord splice in tension (A11A.3, Eqs. 6A.6.12.6.9-3/-4 = LRFD 10th Ed. Eqs. 6.14.2.8.6-3/-4): splice plates entered as in the
//      example (two web splice plates 24 x 1 1/8 at the chord work line; flange plates 9 x 3/4 at +/- 13.875 in), gusset 87.8 in. deep on the
//      splice line with the work point 13.5 in. above its bottom edge. A_g: A 265.1, T 265.05; centroid above the work point A 36.2 - 13.5
//      = 22.7, T 22.66; I_g A 178,592.7 in^4, T 178,593. Gross resistance: A 5076, T 5026.4 (-1.0 %): the example takes S_g to the bottom
//      of the gusset (c = 36.2 in.), the tool to the extreme fibre of all plates on that side (the bottom flange splice plate, 0.75 in. lower:
//      c = 36.91 in.). DIFFERENCE explained (method, conservative). Net section: A 4984 governs (A_n 229.0 from the example's drawing
//      program); T 4784.5 on its own net line through the first chord fastener row (holes entered here are not the example's). NOT
//      COMPARED (the example's net section cannot be rebuilt from its text).
//  11. Rating factors (Eq. 6A.4.2.1-1). The tool takes R_DL (6A.6.12.6.1) unrounded: R_DL = 1 - 0.1(DL/LL - 1)/5; the example rounds it to
//      two decimals. With the example's rounded R_DL the tool's capacities give the example's RF (checked below), so every RF difference is
//      R_DL rounding:
//      M2 block shear Inventory: A 8.21 (R_DL 0.93), T 8.263 (R_DL 0.9342); Operating A 10.64, T 10.711.
//      M4 partial plane Inventory: A 5.17 (0.94), T 5.138 (0.9365); Operating A 6.70, T 6.661.
//      Horizontal shear Inventory: A 7.21 (0.94), T 7.164 (0.9353); Operating A 9.35, T 9.286.
//      M1 bolt shear Operating: A 7.30 (0.90), T 7.364 (0.9052). Inventory: A 5.63 (the tool's C with R_DL 0.90 gives 5.625); the tool does not rate the fastener checks of the design
//      load at Inventory (MBE 4th Ed. 6A.6.12.2: bearing-type connections are evaluated at the operating level for HL-93; engineer decision
//      G4D, 2026-11-10). DIFFERENCE explained (the example shows an Inventory value the article does not require).
//      M1 slip, Service II, Operating: A 14.44 = (0.90(1.00)(3549) - 908.8)/158.3, T 16.68 = (3549 - 908.8)/158.3: the example applies
//      phi_s phi_c to a service limit state; MBE Eq. 6A.4.2.1-4 (service) has no phi_s / phi_c and C6A.4.2.1 takes phi = 1.0 for non-strength
//      limit states. DIFFERENCE explained (the tool follows the article; noted for the engineer in the pending log).
// Not compared: M1 block shear (the example's shear planes cross the local section loss on part of their length; the tool takes one
// uniform thickness per plate), the LFR part (A11B), and examples A12 to A14 (lower and upper chord joints with finite element results),
// except the basic corner checks A12.8.2 and A13.7.2 (GPR-1, tests at the end of this file).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { test, ROOT } from './harness.mjs';

const SRC = fs.readFileSync(path.join(ROOT, 'Gusset Plate Rating.html'), 'utf8');
const s0 = SRC.indexOf('const GPR = (function () {'), s1 = SRC.indexOf("if (typeof module !== 'undefined' && module.exports) module.exports = GPR;", s0);
assert.ok(s0 > 0 && s1 > s0, 'GPR engine block found in Gusset Plate Rating.html');
const ctx = { console }; ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(SRC.slice(s0, s1) + '\nthis.GPR = GPR;', ctx);
const GPR = ctx.GPR;

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol + 1e-9, `${msg}: ${a} vs ${b} (tol ${tol})`);
const T1 = 1.125;   // gusset plate thickness, in.
// equivalent thicknesses of the plate with section loss, unrounded, from the example's own strip sums
const TEQ = { m3: 67.54905 / 76.35, m4: 48.0297 / 55.64, ps4: 63.235 / 63.8, hz: 0.95 /* the example rounds here (A11A.7) */ };

function model(tLoss) {
  const P = GPR.defaults();
  P.method = 'lrfr'; P.chord = 'spliced'; P.autoPartial = false;
  P.plates = { n: 2, t: T1, steel: 'A572', Fy: 50, Fu: 65, loss: tLoss == null ? { mode: 'none', per: [0, 0] } : { mode: 'thk', per: [0, T1 - tLoss] },
    // outline: 99.65 in. wide, 87.8 in. deep on the vertical line through the work point, work point 13.5 in. above the bottom edge
    poly: [[-49.825, -13.5], [49.825, -13.5], [49.825, 40], [30, 74.3], [-30, 74.3], [-49.825, 40]] };
  P.ll = [{ name: 'HL-93', kind: 'design', use: 'lrfr', gL: 1.75 }];
  const B = o => ({ grade: 'A325', thr: 'excl', d: 0.875, hole: 'standard', prep: 'drilled', Ns: 1, tf: 0, Af: '', Ap: '', off: 0, ...o });
  const ov = o => ({ wG: '', wN: '', lmid: '', bsLvg: '', bsLvn: '', bsLtg: '', bsLtn: '', ...o });
  const mem = (id, role, ang, fast, F, o, sec) => ({ id, role, ang, sec: sec || { type: 'box', w: 18, d2: 16, desc: '' }, cut: role === 'chord' ? 0 : 18, pattern: 'grid', holes: [], fast: B(fast), F, ovr: ov(o || {}) });
  P.members = [
    // M1: 7 gage lines x 13 rows = 91 bolts per plate, 182 in single shear; one 24 x 7/8 in. filler on the 26.25 x 3/4 in. chord web (A_f, A_p entered)
    mem('M1', 'chord', 180, { nR: 13, nL: 7, p: 3, g: '3', e: 1.5, tf: 0.875, Af: 24 * 0.875, Ap: 26.25 * 0.75 }, { DC: 908.8, DW: 0, LL: [158.3] }, {}, { type: 'box', w: 27, d2: 17.5, desc: '' }),
    mem('M5', 'chord', 0, { nR: 13, nL: 7, p: 3, g: '3', e: 1.5 }, { DC: 1907, DW: 0, LL: [394] }, {}, { type: 'box', w: 27, d2: 17.5, desc: '' }),
    // M2: Whitmore 59.08 in. gross, 6 holes per plate on it; block shear: 2 x 39.68 in. shear, 31 holes per plate on the two shear planes,
    // 15.00 in. tension with 5 holes per plate (hole + 1/16 in. = 1.0 in.)
    mem('M2', 'web', 120, { nR: 13, nL: 6, p: 3, g: '3', e: 22 }, { DC: 1012.8, DW: 0, LL: [236] }, { wG: 59.08, wN: 59.08 - 6, bsLvg: 2 * 39.68, bsLvn: 2 * 39.68 - 31, bsLtg: 15, bsLtn: 10 }),
    mem('M3', 'web', 90, { nR: 10, nL: 2, p: 3, g: '5', e: 14 }, { DC: -12, DW: 0, LL: [0] }, { wG: 76.35, lmid: 5.93 }, { type: 'H', w: 10, d2: 10, desc: '' }),
    mem('M4', 'web', 60, { nR: 13, nL: 6, p: 3, g: '3', e: 22 }, { DC: -985, DW: 0, LL: [-236] }, { wG: 55.64, lmid: 31.5 })
  ];
  // horizontal plane above the chord: 99.65 in. long, 52 holes on the two plates = 26 per plate
  P.planes = [{ kind: 'above', name: 'Horizontal shear plane (A11A.7)', on: true, side: 'auto', Lg: 99.65, Ln: 99.65 - 26 }];
  P.slip = { on: true, cls: 'B' };
  return P;
}
const run = P => { const R = GPR.compute(P); assert.deepEqual([...(R.errors || [])], [], 'input errors'); return R; };
const chk = (R, id) => { const c = R.checks.find(q => q.id === id); assert.ok(c, `check ${id}`); return c; };
const cap = (R, id, d) => chk(R, id).cap.lrfr[d].C;
const rf = (R, id) => chk(R, id).rf.map(q => (q && !q.err ? q.RF : null));   // [Inventory, Operating]
const rdl = r => Math.max(0.9, Math.min(1, 1 - 0.1 * (r - 1) / 5));        // MBE 4th Ed. 6A.6.12.6.1, unrounded
const RFi = (C, R, D, L) => (0.9 * 1.0 * C * R - 1.25 * D) / (1.75 * L), RFo = (C, R, D, L) => (0.9 * 1.0 * C * R - 1.25 * D) / (1.35 * L);

const base = run(model());

test('MBE A11A.2: M1 bolt shear with the filler factor, 182 bolts (A 18.3 kip/bolt, 3330 kips)', () => {
  const lam = (24 * 0.875) / (26.25 * 0.75), R3 = (1 + lam) / (1 + 2 * lam), perBolt = 0.80 * 0.48 * (Math.PI * 0.875 ** 2 / 4) * 120 * R3;
  near(lam, 1.067, 5e-4, 'gamma'); near(R3, 0.66, 5e-3, 'R');
  near(perBolt, 18.3, 0.05, 'per bolt vs published');
  near(cap(base, 'M1-FS', '+'), 182 * perBolt, 0.05, 'tool vs hand');
  near(cap(base, 'M1-FS', '+'), 3330, 0.005 * 3330, 'tool vs published 182 x 18.3');
});

test('MBE A11A.2: M1 bearing 2.4dtF_u (A 122.8 kip/bolt) and slip, Class B (A 3549 kips)', () => {
  near(cap(base, 'M1-BR', '+') / 182, 0.80 * 2.4 * 0.875 * 1.125 * 65, 1e-6, 'bearing per bolt vs hand');
  near(cap(base, 'M1-BR', '+') / 182, 122.8, 0.05, 'bearing per bolt vs published');
  near(cap(base, 'M1-SL', '+'), 3549, 0.05, 'slip vs published');
});

test('MBE A11A.2: M1 rating, bolt shear at Operating (A 7.30 with R_DL rounded to 0.90), slip (A 14.44 with phi_s phi_c on Service II)', () => {
  const C = cap(base, 'M1-FS', '+'), r = rf(base, 'M1-FS');
  assert.equal(r[0], null, 'design-load fastener shear not rated at Inventory (MBE 6A.6.12.2)');
  near(r[1], RFo(C, rdl(908.8 / 158.3), 908.8, 158.3), 1e-9, 'Operating vs hand, R_DL unrounded');
  near(r[1], 7.364, 5e-4, 'Operating, tool');
  near(RFi(C, 0.90, 908.8, 158.3), 5.63, 0.006, 'the example\'s Inventory RF (5.63) from the tool\'s capacity with R_DL rounded to 0.90 (5.625)');
  near(5.63 * 1.75 / 1.35, 7.30, 0.005, 'published Operating = 5.63 x 1.75 / 1.35');
  const s = rf(base, 'M1-SL');
  near(s[1], (3549 - 1.0 * 908.8) / (1.0 * 158.3), 1e-9, 'slip Operating: Eq. 6A.4.2.1-4, no phi_s phi_c');
  near((0.9 * 3549 - 908.8) / 158.3, 14.44, 0.005, 'the example\'s slip RF uses 0.90 x C');
});

test('MBE A11A.4: M2 Whitmore yield (A 6314) and net fracture (A 6210; tool 5875.5 with A_n <= 0.85 A_g)', () => {
  near(cap(base, 'M2-WY', '+'), 6314, 0.5, 'yield vs published');
  near(cap(base, 'M2-WF', '+'), 0.80 * 65 * 0.85 * 132.93, 0.05, 'fracture, tool default (A_n capped at 0.85 A_g)');
  const P = model(); P.code = { capAnOn: 0 }; const R = run(P);
  near(cap(R, 'M2-WF', '+'), 6210, 0.5, 'fracture vs published with the 0.85 A_g limit off');
});

test('MBE A11A.4: M2 block shear (A 5564.6) and its rating factors (A 8.21 / 10.64, R_DL 0.93)', () => {
  const C = cap(base, 'M2-BS', '+'); near(C, 5564.6, 0.05, 'block shear vs published');
  const r = rf(base, 'M2-BS'), R = rdl(1012.8 / 236);
  near(r[0], RFi(C, R, 1012.8, 236), 1e-9, 'Inventory vs hand'); near(r[1], RFo(C, R, 1012.8, 236), 1e-9, 'Operating vs hand');
  near(r[0], 8.263, 5e-4, 'Inventory, tool'); near(r[1], 10.711, 5e-4, 'Operating, tool');
  near(RFi(C, 0.93, 1012.8, 236), 8.21, 0.005, 'published Inventory with R_DL 0.93'); near(8.21 * 1.75 / 1.35, 10.64, 0.005, 'published Operating = 8.21 x 1.75 / 1.35');
});

test('MBE A11A.5: M3 Whitmore buckling, one plate with t_eq = 0.8847 in. (A 7231.9)', () => {
  near(cap(run(model(TEQ.m3)), 'M3-WB', '-'), 7231.9, 0.5, 'phi_cg (Whit1 + Whit2) vs published');
});

test('MBE A11A.6: M4 Whitmore buckling (A 4207.1) and partial shear plane (A 3978.5), rating factors (A 5.17 / 6.70, R_DL 0.94)', () => {
  near(cap(run(model(TEQ.m4)), 'M4-WB', '-'), 4207.1, 0.5, 'Whitmore buckling vs published');
  const P = model(TEQ.ps4);
  P.planes.push({ kind: 'user', name: 'M4 partial shear plane (A11A.6)', on: true, side: 'auto', x1: 3.5, y1: 9.5, x2: 3.5, y2: 73.3, seg: true, loaded: 'M4', Lg: 63.8, Ln: 63.8 });
  const R = run(P), C = cap(R, 'SP2-Y', '-'), cos30 = Math.cos(Math.PI / 6);
  near(C, 1.00 * 0.88 * 0.58 * 50 * 63.8 * (TEQ.ps4 + T1), 1e-6, 'tool vs hand (force along the plane)');
  near(C / cos30, 3978.5, 0.5, 'as member force (/ cos 30) vs published');
  const r = rf(R, 'SP2-Y'), Rd = rdl(985 / 236);
  near(r[0], RFi(C / cos30, Rd, 985, 236), 1e-9, 'Inventory vs hand'); near(r[0], 5.138, 5e-4, 'Inventory, tool'); near(r[1], 6.661, 5e-4, 'Operating, tool');
  near(RFi(3978.5, 0.94, 985, 236), 5.17, 0.005, 'published Inventory with R_DL 0.94'); near(5.17 * 1.75 / 1.35, 6.70, 0.005, 'published Operating = 5.17 x 1.75 / 1.35');
});

test('MBE A11A.7: horizontal shear plane, yield (A 5277, t_eq 0.95) and fracture (A 4998), rating factors (A 7.21 / 9.35, R_DL 0.94)', () => {
  near(cap(run(model(TEQ.hz)), 'SP1-Y', '+'), 5277, 0.5, 'shear yield with loss vs published');
  const C = cap(base, 'SP1-U', '+'); near(C, 4998, 0.5, 'shear fracture vs published');
  near(chk(base, 'SP1-U').dem.DC, -998.9, 0.05, 'horizontal dead load on the plane (P_HDL 998.9)');
  const r = rf(base, 'SP1-U'), Rd = rdl(998.9 / 236);
  near(r[0], 7.164, 5e-4, 'Inventory, tool'); near(r[1], 9.286, 5e-4, 'Operating, tool'); near(r[0], RFi(C, Rd, 998.9, 236), 1e-3, 'Inventory vs hand');
  near(RFi(4998, 0.94, 998.9, 236), 7.21, 0.005, 'published Inventory with R_DL 0.94'); near(7.21 * 1.75 / 1.35, 9.35, 0.005, 'published Operating = 7.21 x 1.75 / 1.35');
});

test('MBE A11A.3: chord splice gross section (A_g, centroid and I_g match; resistance A 5076, tool 5026.4 with c to the extreme plate)', () => {
  const P = model();
  P.splice = { plates: [{ n: 2, w: 24, t: 1.125, Fy: 50, Fu: 65, nh: 7, y: 0, orient: 'web' },
    { n: 1, w: 9, t: 0.75, Fy: 50, Fu: 65, nh: 2, y: 13.875, orient: 'flange' }, { n: 1, w: 9, t: 0.75, Fy: 50, Fu: 65, nh: 2, y: -13.875, orient: 'flange' }] };
  const R = run(P), q = chk(R, 'SPL-TY').cap.lrfr['+'];
  // hand: A_g = 2(1.125)(87.8) + 2(24)(1.125) + 2(9)(0.75) = 265.05; ybar above the work point 22.658; I_g = 178,593 in^4;
  // tool c = 22.658 + 13.5 + 0.75 = 36.908 -> S_g = 4838.9; 0.85(50)/(1/265.05 + 22.658/4838.9) = 5026.4
  const Ag = 2 * 1.125 * 87.8 + 2 * 24 * 1.125 + 2 * 9 * 0.75;
  near(Ag, 265.1, 0.05, 'A_g vs published');
  assert.match(q.subst, /\\frac\{1\}\{265\.050\} \+ \\frac\{22\.658\}\{4838\.8\d\}/, 'tool A_g, e and S_g in the worked step');
  near(4838.85 * (22.658 + 13.5 + 0.75), 178592.7, 30, 'I_g implied by the tool vs published');
  near(q.C, 5026.4, 0.05, 'gross resistance, tool');
  near(0.85 * 50 * 4933.5 * 265.1 / (4933.5 + 22.7 * 265.1), 5076, 0.5, 'published gross resistance with c = 36.2 (bottom of gusset)');
});

// GPR-1 (engineer 2026-12-13): basic corner check, MBE 4th Ed. 6A.6.12.6.7b, against MBE App. A, A12.8.2 (member M4 at L16, pp. A-319 to A-322)
// and A13.7.2 (member M2 at U10, pp. A-344 to A-347). The corner geometry is entered as the examples give it (numbers only). The examples' own
// rounding (r = 0.22 / 0.14 in. printed) is not used in their arithmetic, which takes r = t/sqrt(12) unrounded, as the tool does.
function cornerModel(t, Fy, bcc, F) {
  const P = model(); P.plates.t = t; P.plates.Fy = Fy; const m = P.members.find(q => q.id === 'M4'); m.bcc = { on: '1', ...bcc }; m.F = F; return P;
}
test('MBE A12.8.2: M4 basic corner check (A P_r 1672 per plate, C 3343; RF 0.76 / 0.98 with R_DL 0.94)', () => {
  const R = run(cornerModel(0.75, 45, { Lp: 47.49, Lo: 49.81, ep: 23.69, eo: 12.26, th: 51.1, sbs: 'p', L1: 11.91, L2: 12.91, a: 8.26, b: 49.81 }, { DC: -1790, DW: 0, LL: [-442] }));
  const q = chk(R, 'M4-BCC').cap.lrfr['-'], z = q.z, w = q.per[0];
  near(z.dp, 36.00, 0.01, 'd_par (A 36.00)'); near(z.dq, 48.59, 0.01, 'd_ort (A 48.59)'); near(z.cmp, 1.31, 0.005, 'comparison (A 1.31, parallel surface at yield)');
  near(z.tp, 24.29, 0.005, 'tau_par (A 24.29)'); near(z.sp, 15.98, 0.005, 'sigma_par (A 15.98)'); near(z.tq, 19.59, 0.005, 'tau_ort (A 19.59)'); near(z.sq, 4.94, 0.005, 'sigma_ort (A 4.94)');
  near(w.Fes, 87.12, 0.05, 'F_e,sbs (A 87.12)'); near(w.Fcs, 36.25, 0.01, 'F_cr,sbs (A 36.25)'); near(z.s1s, 33.56, 0.01, 'sigma_1,sbs (A 33.56)');
  near(w.Fel, 465, 1, 'F_e,lbs (A 465)'); near(w.Fcl, 43.22, 0.01, 'F_cr,lbs (A 43.22)'); near(z.s1l, 22.21, 0.01, 'sigma_1,lbs (A 22.21)'); assert.equal(w.Rb, 1, 'R_b = 1.0');
  near(w.pn, 1672, 1, 'P_r per plate (A 1672)'); near(q.C, 3343, 1, 'C = 2 P_r (A 3343)');
  const r = rf(R, 'M4-BCC'); near(r[0], RFi(q.C, rdl(1790 / 442), 1790, 442), 1e-9, 'Inventory vs hand'); near(r[0], 0.76, 0.005, 'Inventory (A 0.76)'); near(r[1], 0.98, 0.006, 'Operating (A 0.98; tool R_DL unrounded)');
  assert.ok(chk(R, 'M4-WB').replLrfr === 'M4-BCC' && rf(R, 'M4-WB').every(x => x === null), 'M4 Whitmore buckling replaced in LRFR (6A.6.12.6.7, "alternatively")');
});
test('MBE A13.7.2: M2 basic corner check, orthogonal surface at yield (A P_r 1130 per plate, C 2260; RF -0.13 / -0.17 with R_DL 0.96)', () => {
  const R = run(cornerModel(0.5, 51, { Lp: 37.43, Lo: 40, ep: 18.91, eo: 10.82, th: 53.5, sbs: 'o', L1: 10.35, L2: 11.06, a: 7.41, b: 37.43 }, { DC: -1680, DW: 0, LL: [-608] }));
  const q = chk(R, 'M4-BCC').cap.lrfr['-'], z = q.z, w = q.per[0];
  near(z.cmp, 0.99, 0.005, 'comparison (A 0.99, orthogonal surface at yield)');
  near(z.tq, 29.07, 0.005, 'tau_ort (A 29.07)'); near(z.sq, 8.08, 0.005, 'sigma_ort (A 8.08)'); near(z.tp, 27.27, 0.01, 'tau_par (A 27.27)'); near(z.sp, 17.46, 0.01, 'sigma_par (A 17.46)');
  near(w.Fes, 52.03, 0.05, 'F_e,sbs (A 52.03)'); near(w.Fcs, 33.84, 0.01, 'F_cr,sbs (A 33.84)'); near(z.s1s, 33.39, 0.01, 'sigma_1,sbs (A 33.39)');
  near(w.Fel, 257, 1, 'F_e,lbs (A 257, with a = 7.41)'); near(w.Fcl, 46.94, 0.01, 'F_cr,lbs (A 46.94)'); near(z.s1l, 37.36, 0.01, 'sigma_1,lbs (A 37.36)'); assert.equal(w.Rb, 1, 'R_b = 1.0');
  near(w.pn, 1130, 1, 'P_r per plate (A 1130)'); near(q.C, 2260, 1, 'C (A 2260)');
  const r = rf(R, 'M4-BCC'); near(r[0], -0.13, 0.005, 'Inventory (A -0.13)'); near(r[1], -0.17, 0.005, 'Operating (A -0.17)');
});
test('GPR-1: long buckling span a/b >= 0.75 (Eqs. 6A.6.12.6.7b-16, -17, by hand) and the check off by default (results unchanged)', () => {
  const R = run(cornerModel(0.75, 45, { Lp: 47.49, Lo: 49.81, ep: 23.69, eo: 12.26, th: 51.1, sbs: 'p', L1: 11.91, L2: 12.91, a: 40, b: 49.81 }, { DC: -1790, DW: 0, LL: [-442] }));
  const w = chk(R, 'M4-BCC').cap.lrfr['-'].per[0], x = Math.log(40 / 49.81), K = 4.6 - 6.4 * x + 4.3 * x * x - x ** 3;
  near(w.Fel, K * Math.PI ** 2 * 29000 / (12 * (1 - 0.09) * (49.81 / 0.75) ** 2), 1e-6, 'F_e,lbs by Eq. -16 with K_lbs from Eq. -17');
  assert.ok(!base.checks.some(c => c.ls === 'bcc' || c.replLrfr), 'no corner check unless chosen');
});
